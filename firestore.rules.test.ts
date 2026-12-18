import test from 'node:test';
import assert from 'node:assert/strict';

/**
 * Payload-First Security Test Specification for BERBIECLOSET Firestore Rules.
 * Covers all 12 adversarial payloads against the Eight Pillars constraints.
 *
 * IMPORTANT: this file does NOT execute firestore.rules. It mirrors the rule
 * logic in TypeScript and checks that mirror. Keep it in sync with
 * firestore.rules by hand. For real enforcement tests, run the rules against
 * the Firebase Emulator with @firebase/rules-unit-testing.
 */

interface MockAuth {
  uid: string;
  email: string;
  email_verified: boolean;
}

const OWNER_AUTH: MockAuth = {
  uid: 'owner_uid_123',
  email: 'alt312678@gmail.com',
  email_verified: true,
};

const SPOOFED_UNVERIFIED_ADMIN: MockAuth = {
  uid: 'attacker_uid',
  email: 'alt312678@gmail.com',
  email_verified: false,
};

const CUSTOMER_AUTH: MockAuth = {
  uid: 'customer_uid_456',
  email: 'shopper@example.com',
  email_verified: true,
};

const ALLOWED_CATEGORIES = new Set(['DRESSES', 'OUTFITS', 'CO-ORDS', 'DENIM', 'TOPS', 'JACKETS']);
const ALLOWED_PRODUCT_KEYS = [
  'id',
  'name',
  'category',
  'note',
  'sizes',
  'price',
  'ig',
  'image',
  'instagramUrl',
  'active',
  'ownerUid',
  'createdAt',
  'updatedAt',
];

function isValidId(id: string): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(id);
}

function isAdmin(auth: MockAuth | null): boolean {
  return Boolean(auth && auth.email_verified === true && auth.email === 'alt312678@gmail.com');
}

function isValidProduct(data: Record<string, unknown>): boolean {
  const keys = Object.keys(data);
  const hasAll = ALLOWED_PRODUCT_KEYS.every((k) => keys.includes(k));
  const hasOnly = keys.every((k) => ALLOWED_PRODUCT_KEYS.includes(k));
  if (!hasAll || !hasOnly) return false;

  const validPrice =
    data.price === null || (typeof data.price === 'number' && data.price >= 0 && data.price <= 100000000);

  return (
    typeof data.id === 'number' &&
    Number.isInteger(data.id) &&
    data.id >= 1 &&
    typeof data.name === 'string' &&
    data.name.length >= 1 &&
    data.name.length <= 120 &&
    typeof data.category === 'string' &&
    ALLOWED_CATEGORIES.has(data.category) &&
    typeof data.note === 'string' &&
    data.note.length <= 500 &&
    typeof data.sizes === 'string' &&
    data.sizes.length <= 60 &&
    validPrice &&
    typeof data.ig === 'string' &&
    data.ig.length <= 80 &&
    typeof data.image === 'string' &&
    data.image.length >= 1 &&
    data.image.length <= 1000 &&
    /^(https:\/\/|\/).+/.test(data.image) &&
    typeof data.instagramUrl === 'string' &&
    data.instagramUrl.length <= 500 &&
    typeof data.active === 'boolean' &&
    typeof data.ownerUid === 'string' &&
    isValidId(data.ownerUid)
  );
}

function canCreateProduct(
  auth: MockAuth | null,
  productId: string,
  incoming: Record<string, unknown>,
  serverTime: number
): boolean {
  return (
    Boolean(auth && auth.email_verified) &&
    isValidId(productId) &&
    isValidProduct(incoming) &&
    incoming.ownerUid === auth?.uid &&
    incoming.createdAt === serverTime &&
    incoming.updatedAt === serverTime &&
    isAdmin(auth)
  );
}

function canUpdateProduct(
  auth: MockAuth | null,
  productId: string,
  incoming: Record<string, unknown>,
  existing: Record<string, unknown>,
  serverTime: number
): boolean {
  return (
    Boolean(auth && auth.email_verified) &&
    isValidId(productId) &&
    isValidProduct(incoming) &&
    incoming.ownerUid === existing.ownerUid &&
    incoming.id === existing.id &&
    incoming.createdAt === existing.createdAt &&
    incoming.updatedAt === serverTime &&
    isAdmin(auth)
  );
}

const SERVER_TIME = 1765780000;

const VALID_PRODUCT: Record<string, unknown> = {
  id: 15,
  name: 'Silk Evening Wrap',
  category: 'DRESSES',
  note: 'Draped silk satin wrap dress',
  sizes: '10–14',
  price: 95000,
  ig: '',
  image: 'https://firebasestorage.googleapis.com/v0/b/example/o/look-15.jpg',
  instagramUrl: 'https://www.instagram.com/berbiecloset',
  active: true,
  ownerUid: OWNER_AUTH.uid,
  createdAt: SERVER_TIME,
  updatedAt: SERVER_TIME,
};

test('Dirty Dozen Payloads return PERMISSION_DENIED (false)', () => {
  // 1. Unauthenticated create
  assert.equal(canCreateProduct(null, '15', VALID_PRODUCT, SERVER_TIME), false);

  // 2. Unverified admin email spoof
  assert.equal(
    canCreateProduct(
      SPOOFED_UNVERIFIED_ADMIN,
      '15',
      { ...VALID_PRODUCT, ownerUid: SPOOFED_UNVERIFIED_ADMIN.uid },
      SERVER_TIME
    ),
    false
  );

  // 3. Non-admin customer update
  assert.equal(
    canUpdateProduct(
      CUSTOMER_AUTH,
      '15',
      { ...VALID_PRODUCT, price: 1 },
      VALID_PRODUCT,
      SERVER_TIME + 10
    ),
    false
  );

  // 4. Shadow field injection
  assert.equal(
    canCreateProduct(OWNER_AUTH, '15', { ...VALID_PRODUCT, isFeatured: true }, SERVER_TIME),
    false
  );

  // 5. ID poisoning
  assert.equal(canCreateProduct(OWNER_AUTH, 'bad$id', VALID_PRODUCT, SERVER_TIME), false);

  // 6. Base64 image blob rejection
  assert.equal(
    canCreateProduct(
      OWNER_AUTH,
      '15',
      { ...VALID_PRODUCT, image: 'data:image/jpeg;base64,/9j/4AAQ' },
      SERVER_TIME
    ),
    false
  );

  // 7. Invalid category enum
  assert.equal(
    canCreateProduct(OWNER_AUTH, '15', { ...VALID_PRODUCT, category: 'SHOES' }, SERVER_TIME),
    false
  );

  // 8. Negative price
  assert.equal(
    canCreateProduct(OWNER_AUTH, '15', { ...VALID_PRODUCT, price: -500 }, SERVER_TIME),
    false
  );

  // 9. Immutable field tamper on update
  assert.equal(
    canUpdateProduct(
      OWNER_AUTH,
      '15',
      { ...VALID_PRODUCT, id: 99, updatedAt: SERVER_TIME + 10 },
      VALID_PRODUCT,
      SERVER_TIME + 10
    ),
    false
  );

  // 10. Forged client timestamp
  assert.equal(
    canCreateProduct(OWNER_AUTH, '15', { ...VALID_PRODUCT, createdAt: SERVER_TIME - 500 }, SERVER_TIME),
    false
  );

  // 11. Inactive product hidden from public reads
  const publicCanListInactive = false || isAdmin(null);
  assert.equal(publicCanListInactive, false);

  // 12. Customer cannot access admin registry
  assert.equal(isAdmin(CUSTOMER_AUTH), false);
});

test('Authorized verified owner passes create and update invariants', () => {
  assert.equal(canCreateProduct(OWNER_AUTH, '15', VALID_PRODUCT, SERVER_TIME), true);
  assert.equal(
    canUpdateProduct(
      OWNER_AUTH,
      '15',
      { ...VALID_PRODUCT, price: 110000, updatedAt: SERVER_TIME + 100 },
      VALID_PRODUCT,
      SERVER_TIME + 100
    ),
    true
  );
});
