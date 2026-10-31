import { existsSync } from 'node:fs';
import { basename, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { net, protocol } from 'electron';

export function registerMediaSchemePrivileges(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: 'media',
      privileges: {
        standard: true,
        secure: true,
        supportFetchAPI: true,
        stream: true,
        corsEnabled: true
      }
    }
  ]);
}

export function registerMediaProtocolHandler(mediaVaultDir: string): void {
  protocol.handle('media', async (request) => {
    try {
      const parsed = new URL(request.url);
      // URL shape: media://asset/<fileName>
      const rawName = decodeURIComponent(parsed.pathname.replace(/^\/+/, ''));
      const safeFileName = basename(rawName);
      if (!safeFileName) {
        return new Response('Not Found', { status: 404 });
      }

      const fullPath = join(mediaVaultDir, safeFileName);
      if (!existsSync(fullPath)) {
        return new Response('Media Asset Not Found', { status: 404 });
      }

      return net.fetch(pathToFileURL(fullPath).toString(), {
        headers: request.headers
      });
    } catch {
      return new Response('Bad Media Request', { status: 400 });
    }
  });
}

