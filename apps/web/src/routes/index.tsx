import { createFileRoute } from '@tanstack/react-router';
import { Home } from '../components/Home';
import { content } from '../content';

const injuries = content.injuries.map((b) => b.injury);

export const Route = createFileRoute('/')({ component: () => <Home injuries={injuries} /> });
