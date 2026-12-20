export interface DocLink {
  readonly title: string;
  readonly description: string;
  readonly href: string;
}

const REPO = 'https://github.com/MassivDash/single';

export const docLinks: readonly DocLink[] = [
  {
    title: 'Agent rules',
    description: 'The workflow every agent follows: TDD, YAGNI, coverage, review before commit.',
    href: `${REPO}/blob/main/AGENTS.md`,
  },
  {
    title: 'How it builds',
    description: 'Critical CSS, inlining into one file, and the size budget.',
    href: `${REPO}#under-the-hood`,
  },
  {
    title: 'Agent skill',
    description: 'Install it so Claude Code, Antigravity or Codex start every report here.',
    href: `${REPO}/tree/main/skills`,
  },
];
