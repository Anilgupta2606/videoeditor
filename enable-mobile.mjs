import {execFileSync} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';

const cli = '/Applications/Tailscale.app/Contents/MacOS/Tailscale';
const tailscale = (...args) => execFileSync(cli,args,{encoding:'utf8',timeout:30000});
const status = JSON.parse(tailscale('status','--json'));
const owner = status.User?.[status.Self?.UserID]?.LoginName;
const dns = status.Self?.DNSName?.replace(/\.$/,'');
if(status.BackendState !== 'Running' || !owner || !dns?.endsWith('.ts.net'))
  throw Error('Sign in to Tailscale on this Mac first.');
const host = dns + ':9443';
const config = JSON.parse(tailscale('serve','status','--json') || '{}');
const target = 'http://127.0.0.1:8937';
if(config.AllowFunnel?.[host] || (config.TCP?.['9443'] && config.Web?.[host]?.Handlers?.['/']?.Proxy !== target))
  throw Error('Port 9443 is already in use. No changes made.');
mkdirSync(new URL('./.build/',import.meta.url),{recursive:true});
writeFileSync(new URL('./.build/mobile.json',import.meta.url),JSON.stringify({host,owner}),{mode:0o600});
tailscale('serve','--bg','--https=9443',target);
console.log('Open https://' + host + '/ on your phone with Tailscale connected.');
