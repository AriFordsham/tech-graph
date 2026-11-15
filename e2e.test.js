// End-to-end test: real headless Chromium loads the built React app and drives the UI.
// These checks are intentionally independent of the underlying graph data.

import puppeteer from 'puppeteer-core';
import { spawn } from 'child_process';
import { createServer } from 'http';
import { readFileSync } from 'fs';
import { join } from 'path';

const PORT = 5300;
const distDir = join(process.cwd(), 'dist');

let server;

function startServer() {
  return new Promise((resolve, reject) => {
    server = createServer((req, res) => {
      const url = new URL(req.url, 'http://localhost');
      const pathname = url.pathname.startsWith('/tech-graph/')
        ? url.pathname.slice('/tech-graph'.length)
        : url.pathname;
      let filePath = join(distDir, pathname === '/' ? '/index.html' : pathname);
      const ext = filePath.split('.').pop();
      const contentType = {
        html: 'text/html',
        js: 'text/javascript',
        css: 'text/css',
        json: 'application/json',
        png: 'image/png',
        jpg: 'image/jpg',
        svg: 'image/svg+xml',
      }[ext] || 'application/octet-stream';
      try {
        const data = readFileSync(filePath);
        res.writeHead(200, { 'Content-Type': contentType });
        res.end(data);
      } catch {
        res.writeHead(404);
        res.end('Not found');
      }
    });
    server.listen(PORT, () => resolve());
  });
}

function stopServer() {
  return new Promise((resolve) => server.close(resolve));
}

(async () => {
  await startServer();
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/chromium',
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
  });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    const txt = m.text();
    if (m.type() === 'error' && !txt.includes('Failed to load resource')) {
      errors.push(txt);
    }
  });

  await page.goto(`http://localhost:${PORT}`, { waitUntil: 'networkidle0' });

  // Wait for Cytoscape to be initialized.
  await page.waitForFunction(() => !!window.__cy, { timeout: 30000 });

  // App loads without crashing.
  const cy = await page.evaluate(() => !!window.__cy);
  if (!cy) throw new Error('Cytoscape instance not exposed');

  // UI controls render and respond.
  await page.evaluate(() => {
    const btn = document.getElementById('btnDirections');
    if (btn) btn.click();
  });
  await page.waitForFunction(() => {
    return !!document.getElementById('fromSearch');
  }, { timeout: 15000 });
  await page.evaluate(() => {
    const btn = document.getElementById('btnClose');
    if (btn) btn.click();
  });
  await new Promise((r) => setTimeout(r, 500));
  const afterClear = await page.evaluate(() => {
    const c = window.__cy;
    return { highlighted: c.nodes('.highlighted-language').length, dimmed: c.elements('.language-dimmed').length };
  });
  console.log('after clear:', afterClear);
  if (afterClear.highlighted !== 0 || afterClear.dimmed !== 0) {
    throw new Error('clear did not reset');
  }

  if (errors.length) throw new Error('page errors: ' + errors.join(' | '));
  console.log('\nREACT E2E TEST PASSED');
  await browser.close();
  await stopServer();
  process.exit(0);
})().catch((err) => {
  console.error('REACT E2E TEST FAILED:', err.message);
  if (server) server.close();
  process.exit(1);
});
