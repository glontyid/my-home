import { spawn } from 'node:child_process';

export const maxPdfBytes = 4 * 1024 * 1024;
const maxTextBytes = 512 * 1024;

export const isPdf = (data: Buffer): boolean => data.length <= maxPdfBytes && data.subarray(0, 5).toString('ascii') === '%PDF-';

export const readPdf = (pdf: Buffer): Promise<string> => {
    if (!isPdf(pdf)) {
        return Promise.resolve('');
    }

    return new Promise((resolve, reject) => {
        const child = spawn('pdftotext', ['-layout', '-f', '1', '-l', '3', '-', '-'], {
            stdio: ['pipe', 'pipe', 'ignore'],
            timeout: 8000,
            killSignal: 'SIGKILL',
        });
        const chunks: Buffer[] = [];
        let size = 0;
        child.stdout.on('data', (chunk: Buffer) => {
            size += chunk.length;
            if (size > maxTextBytes) child.kill('SIGKILL');
            else chunks.push(chunk);
        });
        child.stdin.on('error', () => undefined);
        child.on('error', reject);
        child.on('close', (code) => resolve(code === 0 && size <= maxTextBytes ? Buffer.concat(chunks).toString('utf8') : ''));
        child.stdin.end(pdf);
    });
};
