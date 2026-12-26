import type { MatchProfileState } from '@career-radar/contracts';

const setup = {
  MISSING: 'No search profile was found at .local/search-profile.json. Add one with your destinations, roles and skills to see matching jobs.',
  UNREVIEWED: 'Your search profile is still a draft. Mark it reviewed to see matching jobs.',
  INVALID: 'Your search profile could not be read. Check it against the example in fixtures/profiles.',
} as const;

export function ProfileNotice({ state }: { state: Exclude<MatchProfileState, 'READY'> }) {
  return <section className="card fill notice"><h1>Set up your search profile</h1><p>{setup[state]}</p></section>;
}

export function LoadProblem({ title }: { title: string }) {
  return <section className="card fill notice" role="alert"><h1>{title} couldn’t be loaded</h1><p>Check that the local API is running, then refresh.</p></section>;
}
