import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { BadRequestException, Catch, ConsoleLogger, Controller, Get, HttpException, Inject, Injectable, Module, NotFoundException, Param, Query, ServiceUnavailableException } from '@nestjs/common';
import type { ArgumentsHost, DynamicModule, ExceptionFilter } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { europeMatchesResponseSchema, indiaMatchesResponseSchema, jobsQuerySchema, matchReviewAction, matchTrack, reviewDecision, safeWebUrl, sourcesQuerySchema } from '@career-radar/contracts';
import type { EuropeMatchesResponse, IndiaMatchesResponse, MatchProfileState, SearchProfile } from '@career-radar/contracts';
import { assessEuropeCandidate, europeMatches, indiaMatches, postingFacts, readSearchProfile, readSponsorMapping, registerKey, ukLicence, visaOutlook } from '@career-radar/core';
import { ConflictException, ForbiddenException, Headers, Put } from '@nestjs/common';
import { postingDetails, postingReviews, readTrial, recordPostingReview, recordTrialDecision, registerStatus, trialPool } from '@career-radar/database';
import { JobsReader, pendingMigrations } from '@career-radar/database';
import type { Pool } from 'pg';
import { z } from 'zod';

const DATABASE = Symbol('DATABASE');

interface HttpResponse {
  locals: Record<string, unknown>;
  status(code: number): HttpResponse;
  json(body: unknown): void;
  setHeader(name: string, value: string): void;
  on(event: 'finish', listener: () => void): void;
  statusCode: number;
}

@Catch()
class ApiErrorFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<HttpResponse>();
    const status = exception instanceof HttpException ? exception.getStatus() : 500;
    const body = exception instanceof HttpException ? exception.getResponse() : null;
    const controlled = body !== null && typeof body === 'object' && 'code' in body && 'message' in body ? body : null;
    if (status >= 500 && status !== 503) console.error(JSON.stringify({ level: 'error', code: 'HTTP_INTERNAL_ERROR', requestId: response.locals.requestId }));
    response.status(status).json({ error: {
      code: controlled?.code ?? (status === 404 ? 'NOT_FOUND' : status >= 500 ? 'INTERNAL_ERROR' : 'INVALID_REQUEST'),
      message: controlled?.message ?? (status === 404 ? 'Endpoint not found' : status >= 500 ? 'Request could not be completed' : 'Invalid request'),
      requestId: response.locals.requestId,
      ...(controlled && 'details' in controlled ? { details: controlled.details } : {}),
    } });
  }
}

@Injectable()
class JobsService {
  private readonly reader: JobsReader;
  constructor(@Inject(DATABASE) pool: Pool) { this.reader = new JobsReader(pool); }
  sources(input: unknown) {
    const query = sourcesQuerySchema.safeParse(input);
    if (!query.success) throw new BadRequestException({ code: 'INVALID_QUERY', message: 'Query parameters failed validation', details: query.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })) });
    return this.reader.sources(query.data);
  }
  list(input: unknown) {
    const query = jobsQuerySchema.safeParse(input);
    if (!query.success) throw new BadRequestException({ code: 'INVALID_QUERY', message: 'Query parameters failed validation', details: query.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })) });
    return this.reader.list(query.data);
  }
  async get(id: string) {
    if (!z.uuid().safeParse(id).success) throw new BadRequestException({ code: 'INVALID_JOB_ID', message: 'Job ID must be a UUID' });
    const job = await this.reader.get(id);
    if (!job) throw new NotFoundException({ code: 'JOB_NOT_FOUND', message: 'Job was not found' });
    return { data: job };
  }
}

@Controller('jobs')
class JobsController {
  constructor(@Inject(JobsService) private readonly jobs: JobsService) {}
  @Get()
  list(@Query() query: unknown) { return this.jobs.list(query); }
  @Get(':id')
  get(@Param('id') id: string) { return this.jobs.get(id); }
}

// Review data and the private profile are served to this machine only.
function requireLocalHost(host: string) {
  if (!/^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host)) throw new ForbiddenException();
}

// Writes also need the review marker and no Origin header, so a cross-site form or fetch cannot record a decision.
function requireLocalReview(host: string, origin: string | undefined, marker: string | undefined) {
  requireLocalHost(host);
  if (origin || marker !== '1') throw new ForbiddenException();
}

@Controller('trial')
class TrialController {
  constructor(@Inject(DATABASE) private readonly pool: Pool) {}

  @Get()
  read(@Query() input: unknown, @Headers('host') host: string) {
    requireLocalHost(host);
    const query = z.object({ id: z.uuid().optional() }).strict().safeParse(input);
    if (!query.success) throw new BadRequestException();
    return readTrial(this.pool, query.data.id);
  }

  @Put(':id/:snapshot/:decision/:seconds')
  async decide(@Param() input: unknown, @Headers('host') host: string,
    @Headers('origin') origin: string | undefined, @Headers('x-career-radar-review') marker: string | undefined) {
    requireLocalReview(host, origin, marker);
    const parsed = z.object({ id: z.uuid(), snapshot: z.uuid(), decision: reviewDecision,
      seconds: z.string().regex(/^\d{1,5}$/).transform(Number).pipe(z.number().max(86400)) }).strict().safeParse(input);
    if (!parsed.success) throw new BadRequestException();
    const { id, snapshot, decision, seconds } = parsed.data;
    if (!await recordTrialDecision(this.pool, id, snapshot, decision, seconds)) throw new ConflictException();
    return { recorded: true };
  }
}

type Scanned = Awaited<ReturnType<typeof trialPool>>;

// The review lists: every eligible role newest first, with card facts and the owner's current decision.
// A decision belongs to the posting, so a job in both lists has one decision.
@Controller('matches')
class MatchesController {
  constructor(@Inject(DATABASE) private readonly pool: Pool) {}

  // The reviewed private profile, or the reason there is nothing to match against.
  private async profile(): Promise<{ state: 'READY'; profile: SearchProfile } | { state: Exclude<MatchProfileState, 'READY'> }> {
    try {
      const { profile } = await readSearchProfile(process.env.CAREER_RADAR_PROFILE ?? '.local/search-profile.json');
      return profile.review.status === 'REVIEWED' ? { state: 'READY', profile } : { state: 'UNREVIEWED' };
    } catch (error) { return { state: error instanceof Error && 'code' in error && error.code === 'PROFILE_READ_FAILED' ? 'MISSING' : 'INVALID' }; }
  }

  private collectedAt(scanned: Scanned): string | null {
    return scanned.reduce<Date | null>((max, row) => !max || row.lastSeenAt > max ? row.lastSeenAt : max, null)?.toISOString() ?? null;
  }

  private common(role: Scanned[number], profile: SearchProfile, reviews: Awaited<ReturnType<typeof postingReviews>>) {
    return { postingId: role.id, snapshotId: role.snapshotId, title: role.title, employer: role.employer,
      location: role.location, description: role.description, review: reviews.get(role.id) ?? null, facts: postingFacts(role, profile),
      canonicalUrl: safeWebUrl.safeParse(role.canonicalUrl).success ? role.canonicalUrl : null };
  }

  // D043
  @Get('india')
  async india(@Headers('host') host: string): Promise<IndiaMatchesResponse> {
    requireLocalHost(host);
    const read = await this.profile();
    if (read.state !== 'READY') return { profile: read.state, collectedAt: null, matches: [] };
    const { profile } = read;
    const scanned = await trialPool(this.pool, { light: true });
    const kept = indiaMatches(scanned, profile);
    const details = await postingDetails(this.pool, kept.map(role => role.id));
    // Posting dates arrive with the details, so the order is settled only now.
    const roles = indiaMatches(kept.map(row => ({ ...row, ...details.get(row.id) })), profile);
    const reviews = await postingReviews(this.pool, roles.map(role => role.id));
    return indiaMatchesResponseSchema.parse({ profile: 'READY', collectedAt: this.collectedAt(scanned),
      matches: roles.map(role => ({ ...this.common(role, profile, reviews), inIndia: role.countries.includes('IN'),
        openToIndia: role.indiaRemote === 'ELIGIBLE' ? (role.indiaRemoteEvidence ?? []).slice(0, 5).map(item => item.text.slice(0, 400)) : [] })) });
  }

  // D037
  @Get('europe')
  async europe(@Headers('host') host: string): Promise<EuropeMatchesResponse> {
    requireLocalHost(host);
    const read = await this.profile();
    if (read.state !== 'READY') return { profile: read.state, collectedAt: null, destinationSize: 0, duplicateCopies: 0, matches: [] };
    const { profile } = read;
    // Eligibility needs no stored posting fields, so only the kept postings' details are loaded.
    const scanned = await trialPool(this.pool, { light: true });
    const kept = scanned.filter(candidate => assessEuropeCandidate(candidate, profile)).map(candidate => candidate.id);
    const details = await postingDetails(this.pool, kept);
    const { destinationSize, duplicateCopies, roles } = europeMatches(scanned.map(row => ({ ...row, ...details.get(row.id) })), profile);
    const reviews = await postingReviews(this.pool, roles.map(role => role.id));
    // D038: the employer's UK sponsor licence, from the hand-reviewed mapping and the latest stored register.
    const mapping = await readSponsorMapping(process.env.CAREER_RADAR_SPONSOR_MAPPING ?? 'config/uk-sponsor-register.json').catch(() => {
      console.error(JSON.stringify({ level: 'error', code: 'SPONSOR_MAPPING_INVALID' }));
      return null;
    });
    const register = mapping ? await registerStatus(this.pool, mapping.employers.flatMap(entry => entry.registerNames.map(registerKey))) : null;
    return europeMatchesResponseSchema.parse({ profile: 'READY', collectedAt: this.collectedAt(scanned), destinationSize, duplicateCopies,
      matches: roles.map(role => {
        const match = this.common(role, profile, reviews);
        const employerLicence = ukLicence({ employer: role.employer, countries: role.countries }, mapping, register);
        return { ...match, employerLicence, visaOutlook: visaOutlook(match.facts.sponsorship.result, employerLicence) };
      }) });
  }

  @Put(':track/:posting/:snapshot/:action')
  async review(@Param() input: unknown, @Headers('host') host: string,
    @Headers('origin') origin: string | undefined, @Headers('x-career-radar-review') marker: string | undefined) {
    requireLocalReview(host, origin, marker);
    const parsed = z.object({ track: matchTrack, posting: z.uuid(), snapshot: z.uuid(), action: matchReviewAction }).strict().safeParse(input);
    if (!parsed.success) throw new BadRequestException();
    const { posting, snapshot, action } = parsed.data;
    if (!await recordPostingReview(this.pool, posting, snapshot, action === 'CLEAR' ? null : action)) throw new ConflictException();
    return { recorded: true };
  }
}

@Controller('sources')
class SourcesController {
  constructor(@Inject(JobsService) private readonly jobs: JobsService) {}
  @Get()
  list(@Query() query: unknown) { return this.jobs.sources(query); }
}

@Controller()
class HealthController {
  constructor(@Inject(DATABASE) private readonly pool: Pool) {}
  @Get('health')
  health() { return { status: 'ok', service: 'career-radar', phase: 1 }; }
  @Get('ready')
  async ready() {
    try {
      // Ready only when every migration shipped with this build has been applied.
      if (!(await pendingMigrations(this.pool)).length) return { status: 'ready', database: 'ok' };
    } catch { /* A stable public error envelope must not expose connection details. */ }
    throw new ServiceUnavailableException({ code: 'DATABASE_NOT_READY', message: 'Database unavailable or migrations missing' });
  }
}

@Module({})
class ApiModule {
  static register(pool: Pool): DynamicModule {
    return { module: ApiModule, controllers: [HealthController, JobsController, SourcesController, TrialController, MatchesController], providers: [{ provide: DATABASE, useValue: pool }, JobsService] };
  }
}

export async function createApi(pool: Pool, options: { logging?: boolean } = {}) {
  const app = await NestFactory.create(ApiModule.register(pool), { bodyParser: false, logger: options.logging ? new ConsoleLogger({ json: true }) : false });
  app.use((request: { method: string }, response: HttpResponse, next: () => void) => {
    const requestId = randomUUID();
    response.locals.requestId = requestId;
    response.setHeader('X-Request-Id', requestId);
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    const started = performance.now();
    if (options.logging) response.on('finish', () => console.log(JSON.stringify({ event: 'http_request', requestId, method: request.method, status: response.statusCode, durationMs: Math.round(performance.now() - started) })));
    next();
  });
  app.useGlobalFilters(new ApiErrorFilter());
  await app.init();
  return app;
}
