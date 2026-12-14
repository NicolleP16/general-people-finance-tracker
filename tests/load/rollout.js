import http from 'k6/http';
import { check, sleep } from 'k6';

if (!__ENV.BASE_URL) {
  throw new Error('Set BASE_URL to the demo service URL, including http:// or https://.');
}
const url = `${__ENV.BASE_URL.replace(/\/+$/, '')}/api/health/`;

export const options = {
  vus: 5,
  duration: '3m',
  thresholds: {
    checks: ['rate==1'],
    http_req_failed: ['rate==0'],
    http_req_duration: ['p(95)<500'],
  },
};

export default function () {
  const response = http.get(url, { timeout: '3s', redirects: 0 });
  check(response, { 'health returns HTTP 200': (r) => r.status === 200 });
  sleep(1);
}
