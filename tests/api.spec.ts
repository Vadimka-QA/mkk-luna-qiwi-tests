// tests/playwright/api.spec.ts 

import { test, expect, APIRequestContext } from '@playwright/test';
import dotenv from 'dotenv';
dotenv.config();

const BASE = process.env.QIWI_API_BASE || 'https://qiwi.com';
const TOKEN = process.env.QIWI_API_TOKEN || 'test_token';
const TERM_ID = '99';
const WALLET = '79990000000'; // Укажите реальный номер или оставьте заглушку

test.describe('Qiwi Personal API', () => {
  // Явно указываем тип для TypeScript, чтобы избежать ошибок
  let apiContext: APIRequestContext;
  let paymentId: string;

  test.beforeAll(async ({ playwright }) => {
    // В Playwright контекст создается через playwright.request, а не глобальный request
    apiContext = await playwright.request.newContext({
      baseURL: BASE,
      extraHTTPHeaders: {
        'Accept': 'application/json',
        'Authorization': `Bearer ${TOKEN}`,
        'Content-Type': 'application/json'
      }
    });
  });

  test.afterAll(async () => {
    if (apiContext) {
      await apiContext.dispose();
    }
  });

  test('1. Доступность сервиса GET /payments', async () => {
    const res = await apiContext.get(`/sinap/api/v2/terms/${TERM_ID}/payments`, { params: { rows: 1 } });
    expect(res.status()).toBe(200);
    
    const body = await res.json();
    // Заменили Jest-метод toContainAllKeys на стандартные проверки Playwright
    expect(body).toHaveProperty('data');
    expect(body).toHaveProperty('next');
  });

  test('2. Баланс > 0 GET /funding-sources', async () => {
    const res = await apiContext.get(`/funding-sources/v2/persons/${WALLET}/accounts`);
    expect(res.status()).toBe(200);
    
    const body = await res.json();
    const accounts = body.accounts;
    
    expect(Array.isArray(accounts)).toBe(true);
    for (const acc of accounts) {
      // Проверяем, что баланс больше нуля
      expect(acc.balance.amount).toBeGreaterThan(0);
    }
  });

  test('3. Создание платежа 1₽ POST /payments', async () => {
    const id = `test-${Date.now()}`;
    const payload = {
      id,
      sum: { amount: 1, currency: '643' },
      paymentMethod: { type: 'Account', accountId: '643' },
      fields: { account: '+79990000000' }
    };
    
    const res = await apiContext.post(`/sinap/api/v2/terms/${TERM_ID}/payments`, { data: payload });
    expect(res.status()).toBe(200);
    
    const json = await res.json();
    expect(json.data.paymentId).toBeDefined();
    paymentId = json.data.paymentId;
  });

  test('4. Исполнение платежа POST /payments/{id}/process', async () => {
    // Пропускаем тест, если предыдущий шаг не создал ID платежа
    test.skip(!paymentId, 'paymentId отсутствует');
    
    const res = await apiContext.post(
      `/sinap/api/v2/terms/${TERM_ID}/payments/${paymentId}/process`
    );
    expect(res.status()).toBe(200);
    
    const json = await res.json();
    expect(json.data.status).toBe('PAID');
  });
});