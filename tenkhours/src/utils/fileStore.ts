import { promises as fs } from 'fs';
import path from 'path';

const DATA_DIR = path.join(process.cwd(), 'src', 'data');

function filePath(name: string): string {
  return path.join(DATA_DIR, `${name}.json`);
}

export async function readData<T>(name: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await fs.readFile(filePath(name), 'utf8')) as T;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return fallback;
    throw error;
  }
}

// Serialize writes so concurrent requests don't clobber each other.
let queue: Promise<unknown> = Promise.resolve();

export function updateData<T>(name: string, fallback: T, fn: (data: T) => T): Promise<T> {
  const run = queue.then(async () => {
    const next = fn(await readData(name, fallback));
    await fs.mkdir(DATA_DIR, { recursive: true });
    const target = filePath(name);
    await fs.writeFile(`${target}.tmp`, JSON.stringify(next, null, 2));
    await fs.rename(`${target}.tmp`, target);
    return next;
  });
  queue = run.catch(() => undefined);
  return run;
}
