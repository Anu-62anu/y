// import { describe, it, expect, vi } from 'vitest';
// import { getDashboardTile, sleep } from './utils';
// import type { IDashboard } from '@looker/sdk';

// describe('getDashboardTile', () => {
//   const dashboard: IDashboard = {
//     id: '1',
//     title: 'Test Dashboard',
//     dashboard_elements: [
//       { id: '1', title: 'Tile One', query_id: 100 } as any,
//       { id: '2', title: 'Tile Two', query_id: 200 } as any,
//     ],
//   } as any;

//   it('finds a tile by title case-insensitively', () => {
//     const tile = getDashboardTile(dashboard, 'tile one');
//     expect(tile?.title).toBe('Tile One');
//   });

//   it('returns undefined for missing title', () => {
//     const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
//     const log = vi.spyOn(console, 'log').mockImplementation(() => {});
//     const tile = getDashboardTile(dashboard, 'missing');
//     expect(tile).toBeUndefined();
//     warn.mockRestore();
//     log.mockRestore();
//   });
// });

// describe('sleep', () => {
//   it('resolves after the specified delay', async () => {
//     vi.useFakeTimers();
//     const promise = sleep(1000);
//     vi.advanceTimersByTime(1000);
//     await expect(promise).resolves.toBeUndefined();
//     vi.useRealTimers();
//   });
// });
