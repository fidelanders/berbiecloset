import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { PRODUCTS, Product, INSTAGRAM_URL } from '../data/products';
import {
  ALLOWED_CATEGORIES,
  BLUEPRINT_LIMITS,
  OperationType,
  db,
  handleFirestoreError,
} from '../firebase';

export interface CreateProductInput {
  name: string;
  category: string;
  note: string;
  sizes: string;
  price?: number | null;
  image: string;
  ig?: string;
  instagramUrl?: string;
}

export interface UpdateProductInput {
  name: string;
  category: string;
  note: string;
  sizes: string;
  price?: number | null;
  image?: string;
}

interface CatalogContextType {
  products: Product[];
  isLoading: boolean;
  refreshCatalog: () => Promise<void>;
  createProducts: (items: CreateProductInput[], ownerUid: string) => Promise<Product[]>;
  updateProduct: (product: Product, updates: UpdateProductInput, ownerUid: string) => Promise<void>;
  deleteProduct: (product: Product, ownerUid: string) => Promise<void>;
}

const CatalogContext = createContext<CatalogContextType | undefined>(undefined);

function sanitizeCategory(raw: string): string {
  const upper = raw.trim().toUpperCase();
  return (ALLOWED_CATEGORIES as readonly string[]).includes(upper) ? upper : 'DRESSES';
}

function sanitizePrice(raw?: number | null): number | null {
  if (raw === undefined || raw === null || Number.isNaN(Number(raw))) return null;
  const num = Math.round(Number(raw));
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.min(BLUEPRINT_LIMITS.PRICE_MAX, num);
}

function sanitizeImage(raw: string): string {
  const trimmed = raw.trim().slice(0, BLUEPRINT_LIMITS.IMAGE_MAX);
  if (/^(https:\/\/|\/).+/.test(trimmed)) return trimmed;
  throw new Error('Image must be a valid HTTPS URL or local asset path.');
}

function mapDocToProduct(data: Record<string, unknown>): Product | null {
  if (typeof data.id !== 'number' || typeof data.name !== 'string') return null;
  return {
    id: data.id,
    name: data.name,
    category: typeof data.category === 'string' ? data.category : 'DRESSES',
    note: typeof data.note === 'string' ? data.note : '',
    sizes: typeof data.sizes === 'string' && data.sizes ? data.sizes : undefined,
    price: typeof data.price === 'number' ? data.price : undefined,
    ig: typeof data.ig === 'string' ? data.ig : '',
    image: typeof data.image === 'string' ? data.image : '',
    instagramUrl:
      typeof data.instagramUrl === 'string' && data.instagramUrl
        ? data.instagramUrl
        : INSTAGRAM_URL,
  };
}

export const CatalogProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [products, setProducts] = useState<Product[]>(PRODUCTS);
  const [isLoading, setIsLoading] = useState(true);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  const refreshCatalog = useCallback(async () => {
    try {
      const productsQuery = query(
        collection(db, 'products'),
        where('active', '==', true),
        limit(100)
      );

      let productsSnap;
      try {
        productsSnap = await getDocs(productsQuery);
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, 'products');
      }

      let hiddenIds = new Set<number>();
      try {
        const configSnap = await getDoc(doc(db, 'catalogConfig', 'storefront'));
        if (configSnap.exists()) {
          const data = configSnap.data();
          if (Array.isArray(data?.hiddenIds)) {
            hiddenIds = new Set(
              data.hiddenIds.filter((val): val is number => typeof val === 'number')
            );
          }
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, 'catalogConfig/storefront');
      }

      const cloudMap = new Map<number, Product>();
      for (const docSnap of productsSnap.docs) {
        const mapped = mapDocToProduct(docSnap.data());
        if (mapped) {
          cloudMap.set(mapped.id, mapped);
        }
      }

      const merged: Product[] = [];
      for (const starter of PRODUCTS) {
        if (hiddenIds.has(starter.id)) continue;
        const override = cloudMap.get(starter.id);
        merged.push(override || starter);
      }

      for (const cloudItem of cloudMap.values()) {
        if (!PRODUCTS.some((starter) => starter.id === cloudItem.id)) {
          merged.push(cloudItem);
        }
      }

      setProducts(merged);
    } catch (error) {
      if (error instanceof Error) {
        try {
          const parsed = JSON.parse(error.message);
          if (parsed?.operationType) {
            setFatalError(error);
          }
        } catch {
          // Non-structured transient network error; keep bundled catalog visible
        }
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshCatalog();
  }, [refreshCatalog]);

  const createProducts = useCallback(
    async (items: CreateProductInput[], ownerUid: string): Promise<Product[]> => {
      const maxExistingId = products.reduce((max, item) => Math.max(max, item.id), 14);
      let nextId = Math.max(15, maxExistingId + 1);
      const created: Product[] = [];

      for (const item of items) {
        const id = nextId++;
        const docId = String(id);
        const path = `products/${docId}`;

        const cleanName = (item.name.trim() || `Look ${id}`).slice(0, BLUEPRINT_LIMITS.NAME_MAX);
        const cleanCategory = sanitizeCategory(item.category);
        const cleanNote = item.note.trim().slice(0, BLUEPRINT_LIMITS.NOTE_MAX);
        const cleanSizes = (item.sizes.trim() || '10–14').slice(0, BLUEPRINT_LIMITS.SIZES_MAX);
        const cleanPrice = sanitizePrice(item.price);
        const cleanIg = (item.ig || '').trim().slice(0, BLUEPRINT_LIMITS.IG_MAX);
        const cleanImage = sanitizeImage(item.image);
        const cleanInstagramUrl = (item.instagramUrl || INSTAGRAM_URL)
          .trim()
          .slice(0, BLUEPRINT_LIMITS.INSTAGRAM_URL_MAX);

        try {
          await setDoc(doc(db, 'products', docId), {
            id,
            name: cleanName,
            category: cleanCategory,
            note: cleanNote,
            sizes: cleanSizes,
            price: cleanPrice,
            ig: cleanIg,
            image: cleanImage,
            instagramUrl: cleanInstagramUrl,
            active: true,
            ownerUid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, path);
        }

        created.push({
          id,
          name: cleanName,
          category: cleanCategory,
          note: cleanNote,
          sizes: cleanSizes || undefined,
          price: cleanPrice ?? undefined,
          ig: cleanIg,
          image: cleanImage,
          instagramUrl: cleanInstagramUrl,
        });
      }

      await refreshCatalog();
      return created;
    },
    [products, refreshCatalog]
  );

  const updateProduct = useCallback(
    async (product: Product, updates: UpdateProductInput, ownerUid: string) => {
      const docId = String(product.id);
      const path = `products/${docId}`;
      const docRef = doc(db, 'products', docId);

      const cleanName = (updates.name.trim() || product.name).slice(0, BLUEPRINT_LIMITS.NAME_MAX);
      const cleanCategory = sanitizeCategory(updates.category);
      const cleanNote = updates.note.trim().slice(0, BLUEPRINT_LIMITS.NOTE_MAX);
      const cleanSizes = updates.sizes.trim().slice(0, BLUEPRINT_LIMITS.SIZES_MAX);
      const cleanPrice = sanitizePrice(updates.price);
      const cleanImage = sanitizeImage(updates.image ?? product.image);
      const cleanIg = (product.ig || '').slice(0, BLUEPRINT_LIMITS.IG_MAX);
      const cleanInstagramUrl = (product.instagramUrl || INSTAGRAM_URL).slice(
        0,
        BLUEPRINT_LIMITS.INSTAGRAM_URL_MAX
      );

      let existingSnap;
      try {
        existingSnap = await getDoc(docRef);
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, path);
      }

      if (existingSnap.exists()) {
        try {
          await updateDoc(docRef, {
            name: cleanName,
            category: cleanCategory,
            note: cleanNote,
            sizes: cleanSizes,
            price: cleanPrice,
            ig: cleanIg,
            image: cleanImage,
            instagramUrl: cleanInstagramUrl,
            active: true,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, path);
        }
      } else {
        try {
          await setDoc(docRef, {
            id: product.id,
            name: cleanName,
            category: cleanCategory,
            note: cleanNote,
            sizes: cleanSizes,
            price: cleanPrice,
            ig: cleanIg,
            image: cleanImage,
            instagramUrl: cleanInstagramUrl,
            active: true,
            ownerUid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, path);
        }
      }

      await refreshCatalog();
    },
    [refreshCatalog]
  );

  const deleteProduct = useCallback(
    async (product: Product, ownerUid: string) => {
      const isStarter = PRODUCTS.some((starter) => starter.id === product.id);
      const docId = String(product.id);
      const productPath = `products/${docId}`;
      const productRef = doc(db, 'products', docId);

      if (isStarter) {
        const configPath = 'catalogConfig/storefront';
        const configRef = doc(db, 'catalogConfig', 'storefront');
        let configSnap;
        try {
          configSnap = await getDoc(configRef);
        } catch (error) {
          handleFirestoreError(error, OperationType.GET, configPath);
        }

        const rawHidden = configSnap.data()?.hiddenIds;
        const existingHidden: number[] =
          configSnap.exists() && Array.isArray(rawHidden)
            ? rawHidden.filter((v: unknown): v is number => typeof v === 'number')
            : [];

        const nextHidden = Array.from(new Set([...existingHidden, product.id])).slice(
          0,
          BLUEPRINT_LIMITS.HIDDEN_IDS_MAX
        );

        if (configSnap.exists()) {
          try {
            await updateDoc(configRef, {
              hiddenIds: nextHidden,
              updatedAt: serverTimestamp(),
            });
          } catch (error) {
            handleFirestoreError(error, OperationType.UPDATE, configPath);
          }
        } else {
          try {
            await setDoc(configRef, {
              publicVisible: true,
              hiddenIds: nextHidden,
              ownerUid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } catch (error) {
            handleFirestoreError(error, OperationType.CREATE, configPath);
          }
        }
      }

      try {
        await deleteDoc(productRef);
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, productPath);
      }

      await refreshCatalog();
    },
    [refreshCatalog]
  );

  if (fatalError) {
    throw fatalError;
  }

  const value = useMemo(
    () => ({
      products,
      isLoading,
      refreshCatalog,
      createProducts,
      updateProduct,
      deleteProduct,
    }),
    [products, isLoading, refreshCatalog, createProducts, updateProduct, deleteProduct]
  );

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
};

export const useCatalog = () => {
  const context = useContext(CatalogContext);
  if (!context) {
    throw new Error('useCatalog must be used within a CatalogProvider');
  }
  return context;
};
