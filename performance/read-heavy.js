import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = 'http://localhost:8000/api/v1';

export const options = {
    stages: [
        { duration: '30s', target: 10 },
        { duration: '1m', target: 30 },
        { duration: '1m', target: 50 },
        { duration: '30s', target: 0 },
    ],

    summaryTrendStats: [
        'avg',
        'min',
        'med',
        'max',
        'p(95)',
    ],

    thresholds: {
        http_req_duration: ['p(95)<500'],
        http_req_failed: ['rate<0.01'],
        checks: ['rate>0.99'],
    },
};

export default function () {
    // Read villages
    const list = http.get(
        `${BASE_URL}/villages?page=1&limit=20`,
        { tags: { name: 'List villages' } }
    );

    check(list, {
        'List status is 200': (r) => r.status === 200,
    });

    // Search villages
    const search = http.get(
        `${BASE_URL}/villages?search=Village`,
        { tags: { name: 'Search villages' } }
    );

    check(search, {
        'Search status is 200': (r) => r.status === 200,
    });

    sleep(1);
}