// Live relay smoke tests. Pass --wsb for a fresh local Windows Sandbox (#105).
// WinRM (#101) requires DSHCW_LIVE_REMOTE_HOST and a saved credential for that target.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { McpTestClient } from './mcp-test-client.mjs';

const remoteHost = process.env.DSHCW_LIVE_REMOTE_HOST?.trim();
const sandbox = process.argv.includes('--wsb');
if (!sandbox && !remoteHost) {
  throw new Error('Set DSHCW_LIVE_REMOTE_HOST (e.g. 192.168.56.10 or 127.0.0.1:55985) before running test/winrm-live.mjs.');
}

const relayPath = fileURLToPath(new URL('../mcp/hyperv-relay.mjs', import.meta.url));
const client = new McpTestClient(process.execPath, [relayPath], {
  env: {
    ...process.env,
    DSHCW_VM_BACKEND: sandbox ? 'wsb' : 'winrm',
    ...(sandbox ? { DSHCW_WSB_BOOT_TIMEOUT_MS: '180000' } : { DSHCW_REMOTE_HOST: remoteHost }),
    DSHCW_IMAGE_MODE: 'file',
    NODE_ENV: 'test',
    DSHCW_TEST_NO_TAKEOVER: '1',
  },
});

try {
  await client.init(sandbox ? 195000 : undefined);
  const listed = await client.request('tools/list', {});
  const toolNames = (listed.tools ?? []).map(tool => tool.name);
  assert.ok(toolNames.includes('dsh_control_windows_list_windows'), 'tools/list must expose list_windows');

  const health = await client.call('dsh_control_windows_health', {});
  assert.ok(!health.isError, `health failed: ${JSON.stringify(health)}`);

  const windows = await client.call('dsh_control_windows_list_windows', {});
  assert.ok(!windows.isError, `list_windows failed: ${JSON.stringify(windows)}`);

  assert.ok(toolNames.includes('dsh_control_windows_screenshot'));
  const shot = await client.call('dsh_control_windows_screenshot', {});
  assert.ok(!shot.isError, `screenshot failed: ${JSON.stringify(shot)}`);
  const payload = JSON.parse(shot.content.find(part => part.type === 'text').text);
  const screenshotPath = payload.screenshot?.path ?? payload.path;
  const bytes = await readFile(screenshotPath);
  assert.ok(bytes.length > 24 && bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')), 'Expected a nonempty PNG screenshot');

  console.log(JSON.stringify({ passed: true, backend: sandbox ? 'wsb' : 'winrm', ...(!sandbox && { remoteHost }), tools: toolNames.length, screenshotPath }));
} finally {
  if (client.child.exitCode === null && client.child.signalCode === null) {
    const closed = once(client.child, 'close');
    client.child.stdin.end();
    const timeout = setTimeout(() => client.close(), 15000);
    try { await closed; } finally { clearTimeout(timeout); }
  }
}
