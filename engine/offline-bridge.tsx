import type { AnchorHTMLAttributes } from 'react';

declare global {
  interface Window {
    MasaApp?: { postMessage(message: string): void };
    masaGameSearch: string;
    masaGamePath: string;
  }
}

export function leave(path = '/oyna') {
  window.MasaApp?.postMessage(path === '/oyna' ? 'catalog' : 'back');
}

export function PlayLink({ href, onClick, ...props }: AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a {...props} href={href} onClick={event => {
    event.preventDefault();
    onClick?.(event);
    leave(href);
  }} />;
}

export const usePathname = () => window.masaGamePath || '/oyna';
export const useRouter = () => ({ push: leave });
export const currentPlayHref = (path: string) => path;
export const playPath = (path: string) => path;
export async function playFetch(): Promise<Response> {
  return new Response(null, { status: 404 });
}
export const RewardWallet = () => null;
