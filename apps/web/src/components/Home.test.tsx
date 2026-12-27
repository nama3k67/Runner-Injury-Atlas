import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { HomeInjury } from '../regions';
import { Home } from './Home';

const render = async (injuries: HomeInjury[]) => {
  const router = createRouter({
    routeTree: createRootRoute({ component: () => <Home injuries={injuries} /> }),
    history: createMemoryHistory(),
  });
  await router.load();
  return renderToString(<RouterProvider router={router} />).replaceAll('<!-- -->', '');
};
const text = (html: string) => html.replace(/<[^>]+>/g, '');

const knee: HomeInjury = {
  slug: 'goi',
  title: { plain: 'Đau gối', vi: 'Chấn thương gối', en: 'Knee' },
  regions: ['knee-lateral'],
};
const hip: HomeInjury = {
  slug: 'hong',
  title: { plain: 'Đau hông', vi: 'Chấn thương hông', en: 'Hip' },
  regions: ['hip', 'knee-lateral'],
};

describe('Home, from the data alone', () => {
  it('shows only the areas and spots of the injuries it is given', async () => {
    const html = await render([knee]);
    expect(html).toContain('aria-label="Mặt ngoài gối"');
    expect(html).not.toContain('aria-label="Hông"');
    expect(text(html)).not.toContain('Hông, đùi');
    expect(text(html)).toContain('Có thể do chấn thương gối.');
  });

  it('shows a new injury in the list, on the legs and in the notes, with no change here', async () => {
    const html = await render([knee, hip]);
    expect(html).toContain('aria-label="Hông"');
    expect(text(html)).toContain('Hông, đùiChấn thương hôngGốiChấn thương gối');
    // The page opens on the first injury of the list.
    expect(text(html)).toContain('HôngCó thể do chấn thương hông.');
  });

  it('names every injury felt at a spot, as links', async () => {
    const more = ['a', 'b', 'c'].map((slug) => ({
      ...knee,
      slug,
      title: { ...knee.title, vi: `Đau ${slug}` },
    }));
    const html = await render(more);
    expect(text(html)).toContain('Có thể do đau a, đau b hoặc đau c.');
    for (const { slug } of more) expect(html.split(`href="/${slug}"`)).toHaveLength(3);
  });

  it('draws the landscape without injuries', async () => {
    expect(text(await render([]))).toBe('Chấn thương thường gặp');
  });
});
