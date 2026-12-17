export function allowStudio(headers, mobile) {
  const {host, origin} = headers;
  const local = '127.0.0.1:8937';
  if (host === local && !headers['x-forwarded-for'] && !headers['tailscale-user-login']) {
    return !origin || origin === 'http://' + local || origin === 'https://anilgupta2606.github.io';
  }
  return !!mobile?.owner && host === mobile.host &&
    headers['tailscale-user-login'] === mobile.owner &&
    (!origin || origin === 'https://' + mobile.host);
}
