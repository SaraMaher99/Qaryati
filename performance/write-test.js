import http from 'k6/http';
import { check, sleep, fail } from 'k6';

const BASE_URL = 'http://localhost:8000/api/v1';

export const options = {
    stages: [
        { duration: '30s', target: 5 },
        { duration: '1m', target: 10 },
        { duration: '1m', target: 20 },
        { duration: '30s', target: 0 },
    ],

    summaryTrendStats: [
        'avg', 'min', 'med', 'max', 'p(95)'
    ],

    thresholds: {
        http_req_duration: ['p(95)<500'],
        http_req_failed: ['rate<0.01'],
        checks: ['rate>0.99'],
    },
};

// Login once before the load test
export function setup() {
    const login = http.post(
        `${BASE_URL}/auth/login`,
        JSON.stringify({
            email: 'performance@qaryati.test',
            password: __ENV.TEST_PASSWORD,
        }),
        {
            headers: {
                'Content-Type': 'application/json',
            },
        }
    );

    const loginSuccess = check(login, {
        'Login successful': (r) => r.status === 200,
    });

    if (!loginSuccess) {
        fail('Login failed: ' + login.status);
    }

    const response = login.json();
    const token = response.data?.token || response.token;

    if (!token) {
        fail('JWT token not found');
    }

    return { token };
}

export default function (data) {
    const headers = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${data.token}`,
    };

    const uniqueId = `${Date.now()}-${__VU}-${__ITER}`;

    // Create village
    const create = http.post(
        `${BASE_URL}/villages`,
        JSON.stringify({
            currentNameAr: `قرية اختبار ${uniqueId}`,
            currentNameEn: `Write Test ${uniqueId}`,
            governorate: 'NABLUS',
        }),
        {
            headers,
            tags: { name: 'Create village' },
        }
    );

    const created = check(create, {
        'Village created': (r) => r.status === 201,
    });

    if (created) {
        const response = create.json();
        const id = response.data?.id || response.id;

        check(id, {
            'Village ID returned': (value) => Boolean(value),
        });

        if (id) {
            // Update village
            const update = http.patch(
                `${BASE_URL}/villages/${id}`,
                JSON.stringify({
                    currentNameEn: `Updated ${uniqueId}`,
                    meaningOrigin: 'Performance testing',
                }),
                {
                    headers,
                    tags: { name: 'Update village' },
                }
            );

            check(update, {
                'Village updated': (r) => r.status === 200,
            });
        }
    }

    sleep(1);
}