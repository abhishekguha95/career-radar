// A letter and a steady colour per company, so repeated employers are easy to spot in a list.
export function EmployerMark({ employer, large = false }: { employer: string; large?: boolean }) {
  const colour = Array.from(employer).reduce((sum, char) => (sum * 31 + char.codePointAt(0)!) >>> 0, 0) % 6;
  return <span aria-hidden="true" className={large ? 'mark large' : 'mark'} data-colour={colour}>{(Array.from(employer.trim())[0] ?? '?').toUpperCase()}</span>;
}
