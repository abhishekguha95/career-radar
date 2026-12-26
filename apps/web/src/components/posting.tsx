import { postingBlocks } from '../lib/posting-text';

export function Posting({ text, employer }: { text: string | null; employer: string }) {
  if (!text) return <p className="soft">The source did not provide a description.</p>;
  return <div className="posting">{postingBlocks(text, employer).map((block, index) => block.kind === 'heading' ? <h3 key={index}>{block.text}</h3>
    : block.kind === 'list' ? <ul key={index}>{block.items.map((item, i) => <li key={i}>{item}</li>)}</ul>
    : <p key={index}>{block.text}</p>)}</div>;
}
