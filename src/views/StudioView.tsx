import React, { useState, useRef } from 'react';
import {
  Upload,
  Lock,
  Trash2,
  Check,
  X,
  Edit3,
  RefreshCw,
  ExternalLink,
  ImagePlus,
  LogOut,
  Link as LinkIcon,
} from 'lucide-react';
import { uploadImageToCloudinary } from '../lib/cloudinary';
import { useCatalog } from '../context/CatalogContext';
import { useFirebaseAuth } from '../context/FirebaseAuthContext';
import { Product, formatPrice } from '../data/products';
import { ALLOWED_CATEGORIES, BLUEPRINT_LIMITS, OWNER_EMAIL } from '../firebase';

interface StudioViewProps {
  onNavigate: (page: string, params?: { id?: number }) => void;
}

interface PendingUpload {
  tempId: string;
  fileName: string;
  previewUrl: string;
  blob?: Blob;
  imageUrl?: string;
  name: string;
  category: string;
  price: string;
  sizes: string;
  note: string;
}

function deriveTitle(fileName: string): string {
  const base = fileName.replace(/\.[^/.]+$/, '');
  const cleaned = base
    .replace(/[_-]+/g, ' ')
    .replace(/\b(img|wa|dsc|photo|look)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned || cleaned.length < 3) return 'New Arrival Look';
  return cleaned
    .split(' ')
    .slice(0, 5)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

async function fileToOptimizedBlob(file: File): Promise<{ blob: Blob; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const img = new Image();
      img.onerror = () => resolve({ blob: file, previewUrl: dataUrl });
      img.onload = () => {
        const maxDim = 1400;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ blob: file, previewUrl: dataUrl });
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (compressed) => {
            if (!compressed) {
              resolve({ blob: file, previewUrl: dataUrl });
              return;
            }
            const preview = URL.createObjectURL(compressed);
            resolve({ blob: compressed, previewUrl: preview });
          },
          'image/jpeg',
          0.86
        );
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export const StudioView: React.FC<StudioViewProps> = ({ onNavigate }) => {
  const { products, refreshCatalog, createProducts, updateProduct, deleteProduct } = useCatalog();
  const { authReady, user, isOwner, signInWithGoogle, signOutUser } = useFirebaseAuth();

  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [pendingUploads, setPendingUploads] = useState<PendingUpload[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  const [showUrlModal, setShowUrlModal] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [urlError, setUrlError] = useState('');

  const [editingId, setEditingId] = useState<number | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editDraft, setEditDraft] = useState<{
    name: string;
    category: string;
    price: string;
    sizes: string;
    note: string;
    image: string;
  }>({
    name: '',
    category: 'DRESSES',
    price: '',
    sizes: '10–14',
    note: '',
    image: '',
  });
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleGoogleLogin = async () => {
    setAuthError('');
    setAuthLoading(true);
    try {
      await signInWithGoogle();
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      if (msg.includes('popup-closed-by-user')) {
        setAuthError('Sign-in popup was closed before completing.');
      } else {
        setAuthError(msg || 'Unable to sign in with Google.');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || !files.length) return;
    setStatusMessage(null);
    const chosen = Array.from(files)
      .filter((f) => f.type.startsWith('image/'))
      .slice(0, 12);
    if (!chosen.length) {
      setStatusMessage({ type: 'err', text: 'Please select JPG, PNG, or WebP image files.' });
      return;
    }

    const prepared: PendingUpload[] = [];
    for (const file of chosen) {
      const { blob, previewUrl } = await fileToOptimizedBlob(file);
      prepared.push({
        tempId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        fileName: file.name,
        previewUrl,
        blob,
        name: deriveTitle(file.name),
        category: 'DRESSES',
        price: '',
        sizes: '10–14',
        note: '',
      });
    }
    setPendingUploads((prev) => [...prev, ...prepared].slice(0, 12));
  };

  const handleAddImageUrl = (e: React.FormEvent) => {
    e.preventDefault();
    setUrlError('');
    const trimmed = urlInput.trim();
    if (!trimmed.startsWith('https://') && !trimmed.startsWith('/')) {
      setUrlError('Please enter a valid https:// image URL.');
      return;
    }
    setPendingUploads((prev) =>
      [
        ...prev,
        {
          tempId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          fileName: 'external-image',
          previewUrl: trimmed,
          imageUrl: trimmed,
          name: 'New Arrival Look',
          category: 'DRESSES',
          price: '',
          sizes: '10–14',
          note: '',
        },
      ].slice(0, 12)
    );
    setUrlInput('');
    setShowUrlModal(false);
  };

  const updatePendingField = (tempId: string, field: keyof PendingUpload, value: string) => {
    setPendingUploads((prev) =>
      prev.map((item) => (item.tempId === tempId ? { ...item, [field]: value } : item))
    );
  };

  const removePending = (tempId: string) => {
    setPendingUploads((prev) => prev.filter((item) => item.tempId !== tempId));
  };

  const handlePublish = async () => {
    if (!user || !isOwner || !pendingUploads.length) return;
    setIsUploading(true);
    setStatusMessage(null);

    try {
      const readyItems = [];
      for (let i = 0; i < pendingUploads.length; i++) {
        const item = pendingUploads[i];
        let finalImageUrl = item.imageUrl || '';

        if (!finalImageUrl && item.blob) {
          const safeName = item.fileName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 48);
          finalImageUrl = await uploadImageToCloudinary(item.blob, safeName || 'look.jpg');
        }

        readyItems.push({
          name: item.name,
          category: item.category,
          price: item.price ? Number(item.price) : null,
          sizes: item.sizes,
          note: item.note,
          image: finalImageUrl,
        });
      }

      await createProducts(readyItems, user.uid);
      const count = pendingUploads.length;
      setPendingUploads([]);
      setStatusMessage({
        type: 'ok',
        text: `${count} ${count === 1 ? 'look' : 'looks'} published directly to your live storefront.`,
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      setStatusMessage({ type: 'err', text: msg || 'Failed to publish the look.' });
    } finally {
      setIsUploading(false);
    }
  };

  const startEdit = (product: Product) => {
    setEditingId(product.id);
    setEditDraft({
      name: product.name,
      category: product.category,
      price: product.price !== undefined ? String(product.price) : '',
      sizes: product.sizes || '10–14',
      note: product.note,
      image: product.image,
    });
  };

  const handleSaveEdit = async (product: Product) => {
    if (!user || !isOwner) return;
    setSavingEdit(true);
    setStatusMessage(null);
    try {
      await updateProduct(
        product,
        {
          name: editDraft.name,
          category: editDraft.category,
          price: editDraft.price.trim() !== '' ? Number(editDraft.price) : null,
          sizes: editDraft.sizes,
          note: editDraft.note,
          image: editDraft.image,
        },
        user.uid
      );
      setEditingId(null);
      setStatusMessage({
        type: 'ok',
        text: `"${editDraft.name.trim() || product.name}" updated live on the storefront.`,
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Could not update piece.';
      setStatusMessage({ type: 'err', text: msg });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (product: Product) => {
    if (!user || !isOwner) return;
    setDeletingId(product.id);
    setStatusMessage(null);
    try {
      await deleteProduct(product, user.uid);
      setConfirmDeleteId(null);
      setStatusMessage({ type: 'ok', text: `"${product.name}" removed from storefront.` });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Could not remove piece.';
      setStatusMessage({ type: 'err', text: msg });
    } finally {
      setDeletingId(null);
    }
  };

  const sortedProducts = [...products].sort((a, b) => b.id - a.id);

  if (!authReady) {
    return (
      <section className="bc-page bc-studio-page">
        <div className="max-w-md mx-auto bg-[#12100d] border border-[#403522] p-8 rounded-sm mt-6 text-center">
          <p className="text-xs uppercase tracking-widest text-[#b3a17f]">Checking access…</p>
        </div>
      </section>
    );
  }

  if (!user || !isOwner) {
    return (
      <section className="bc-page bc-studio-page">
        <div className="max-w-md mx-auto bg-[#12100d] border border-[#403522] p-6 sm:p-8 rounded-sm mt-6 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#c6a15b]/10 border border-[#c6a15b]/30 flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5 text-[#c6a15b]" />
            </div>
            <div>
              <h1 className="!text-xl !my-0 font-serif text-[#f2e8d4]">Private Access</h1>
              <p className="text-xs text-[#b3a17f] mt-1">
                Sign in with your verified owner Google account to manage the storefront.
              </p>
            </div>
          </div>

          {user && !isOwner && (
            <div className="p-3.5 bg-[#1d1212] border border-[#f87171]/40 text-xs text-[#fecaca] space-y-2 rounded-sm">
              <p>
                Signed in as <strong>{user.email}</strong>. Access is restricted to{' '}
                <strong>{OWNER_EMAIL}</strong>.
              </p>
              <button
                type="button"
                onClick={() => signOutUser()}
                className="text-xs underline text-[#f2e8d4]"
              >
                Sign out and switch Google account
              </button>
            </div>
          )}

          {authError && (
            <p className="text-xs text-[#f87171]" role="alert">
              {authError}
            </p>
          )}

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={authLoading}
            className="bc-button bc-button-dark w-full justify-center"
          >
            {authLoading ? 'Connecting to Google...' : 'Continue with Google'}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="bc-page bc-studio-page">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
        <div>
          <p className="bc-eyebrow">CLOUD CATALOG · {user.email}</p>
          <h1>
            Studio <em>Vault.</em>
          </h1>
          <p className="bc-page-intro mb-0">
            Upload photos, update names, descriptions, or prices live across your storefront.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('shop')}
            className="bc-button bc-button-outline"
          >
            <span>View Collection</span>
            <ExternalLink className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => signOutUser()}
            className="bc-button bc-button-outline"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      <div className="space-y-8">
        {statusMessage && (
          <div
            role="status"
            className={`p-4 border text-xs flex items-center justify-between gap-3 ${
              statusMessage.type === 'ok'
                ? 'bg-[#151a12] border-[#c6a15b]/50 text-[#f2e8d4]'
                : 'bg-[#1d1212] border-[#f87171]/50 text-[#fecaca]'
            }`}
          >
            <span>{statusMessage.text}</span>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              className="text-[#b3a17f] hover:text-[#f2e8d4] p-1"
              aria-label="Dismiss notice"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Upload Zone */}
        <div className="bg-[#12100d] border border-[#403522] p-5 sm:p-8 rounded-sm">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
            <div>
              <h2 className="font-serif text-2xl text-[#f2e8d4]">Upload New Looks</h2>
              <p className="text-xs text-[#b3a17f] mt-1">
                Select up to 12 photos (JPG, PNG, WebP) or add an external HTTPS image URL.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setUrlError('');
                  setShowUrlModal((s) => !s);
                }}
                className="bc-button bc-button-outline"
              >
                <LinkIcon className="w-4 h-4" />
                <span>Add Image URL</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="bc-button bc-button-dark"
              >
                <ImagePlus className="w-4 h-4 text-[#100d07]" />
                <span>Choose Photos</span>
              </button>
            </div>
          </div>

          {showUrlModal && (
            <form
              onSubmit={handleAddImageUrl}
              className="mb-5 p-4 bg-[#0b0b0a] border border-[#382e1e] rounded-sm flex flex-col sm:flex-row gap-3 items-stretch sm:items-center"
            >
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://example.com/look.jpg"
                required
                className="flex-1 bg-[#14120e] border border-[#382e1e] focus:border-[#c6a15b] px-3 py-2 text-xs text-[#f2e8d4] outline-none"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-[#c6a15b] text-[#100d07] text-xs font-semibold rounded-sm"
              >
                Add to Queue
              </button>
              {urlError && <p className="text-xs text-[#f87171]">{urlError}</p>}
            </form>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            onChange={(e) => {
              void handleFilesSelected(e.target.files);
              e.target.value = '';
            }}
          />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              void handleFilesSelected(e.dataTransfer.files);
            }}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`border border-dashed rounded-sm p-8 text-center cursor-pointer transition-colors ${
              isDragging
                ? 'border-[#c6a15b] bg-[#c6a15b]/10'
                : 'border-[#403522] hover:border-[#c6a15b]/70 bg-[#0b0b0a]'
            }`}
          >
            <Upload className="w-7 h-7 text-[#c6a15b] mx-auto mb-3" />
            <p className="font-serif text-base text-[#f2e8d4]">
              Tap to select photos or drag &amp; drop here
            </p>
            <p className="text-xs text-[#8e8067] mt-1">
              Photos publish to Firebase Storage and appear on the Shop page immediately
            </p>
          </div>

          {pendingUploads.length > 0 && (
            <div className="mt-6 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs uppercase tracking-wider text-[#c6a15b]">
                  Ready to Publish ({pendingUploads.length})
                </span>
                <button
                  type="button"
                  onClick={() => setPendingUploads([])}
                  className="text-xs text-[#8e8067] hover:text-[#f2e8d4]"
                >
                  Clear all
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {pendingUploads.map((item) => (
                  <div
                    key={item.tempId}
                    className="flex gap-4 p-4 bg-[#0b0b0a] border border-[#2b2216] rounded-sm"
                  >
                    <img
                      src={item.previewUrl}
                      alt={item.name}
                      className="w-24 h-32 object-cover shrink-0 bg-[#211b11]"
                    />
                    <div className="flex-1 min-w-0 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <input
                          type="text"
                          value={item.name}
                          maxLength={BLUEPRINT_LIMITS.NAME_MAX}
                          onChange={(e) => updatePendingField(item.tempId, 'name', e.target.value)}
                          placeholder="Piece title"
                          aria-label="Piece title"
                          className="w-full bg-[#14120e] border border-[#382e1e] px-2.5 py-1.5 text-sm text-[#f2e8d4] outline-none focus:border-[#c6a15b]"
                        />
                        <button
                          type="button"
                          onClick={() => removePending(item.tempId)}
                          className="text-[#8e8067] hover:text-[#f87171] p-1"
                          aria-label="Remove photo"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={item.category}
                          onChange={(e) =>
                            updatePendingField(item.tempId, 'category', e.target.value)
                          }
                          aria-label="Category"
                          className="bg-[#14120e] border border-[#382e1e] px-2 py-1.5 text-xs text-[#f2e8d4] outline-none focus:border-[#c6a15b]"
                        >
                          {ALLOWED_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>

                        <input
                          type="number"
                          min="0"
                          max={BLUEPRINT_LIMITS.PRICE_MAX}
                          value={item.price}
                          onChange={(e) => updatePendingField(item.tempId, 'price', e.target.value)}
                          placeholder="Price ₦ (optional)"
                          aria-label="Price in Naira"
                          className="bg-[#14120e] border border-[#382e1e] px-2.5 py-1.5 text-xs text-[#f2e8d4] outline-none focus:border-[#c6a15b]"
                        />
                      </div>

                      <input
                        type="text"
                        value={item.sizes}
                        maxLength={BLUEPRINT_LIMITS.SIZES_MAX}
                        onChange={(e) => updatePendingField(item.tempId, 'sizes', e.target.value)}
                        placeholder="Sizes (e.g. 10–14)"
                        aria-label="Sizes"
                        className="w-full bg-[#14120e] border border-[#382e1e] px-2.5 py-1.5 text-xs text-[#f2e8d4] outline-none focus:border-[#c6a15b]"
                      />

                      <textarea
                        rows={2}
                        value={item.note}
                        maxLength={BLUEPRINT_LIMITS.NOTE_MAX}
                        onChange={(e) => updatePendingField(item.tempId, 'note', e.target.value)}
                        placeholder="Product description (e.g. Strapless botanical-print maxi gown)"
                        aria-label="Product description"
                        className="w-full bg-[#14120e] border border-[#382e1e] px-2.5 py-1.5 text-xs text-[#f2e8d4] outline-none focus:border-[#c6a15b] resize-y"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-2 flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  disabled={isUploading}
                  onClick={handlePublish}
                  className="bc-button bc-button-dark justify-center min-h-[50px]"
                >
                  <Check className="w-4 h-4 text-[#100d07]" />
                  <span>
                    {isUploading
                      ? 'Publishing to storefront...'
                      : `Publish ${pendingUploads.length} ${pendingUploads.length === 1 ? 'Look' : 'Looks'} Now`}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Live Catalog Manager */}
        <div>
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="font-serif text-2xl text-[#f2e8d4]">
                Live Storefront Collection ({products.length})
              </h2>
              <p className="text-xs text-[#b3a17f] mt-1">
                Edit the name, description, amount, category, or sizes of any look on the page.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void refreshCatalog()}
              className="bc-button bc-button-outline min-h-[42px] px-4 text-xs"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {sortedProducts.map((product) => {
              const isEditing = editingId === product.id;
              return (
                <div
                  key={product.id}
                  className={`bg-[#12100d] border p-4 rounded-sm flex gap-4 ${
                    isEditing
                      ? 'md:col-span-2 lg:col-span-3 border-[#c6a15b]/70 flex-col sm:flex-row'
                      : 'border-[#2b2216]'
                  }`}
                >
                  <img
                    src={product.image}
                    alt={product.name}
                    loading="lazy"
                    onError={(e) => {
                      if (product.id <= 9) {
                        (e.currentTarget as HTMLImageElement).src =
                          `/assets/img/collection/look-0${product.id}.jpg`;
                      }
                    }}
                    className={`${
                      isEditing ? 'w-28 h-36 sm:w-32 sm:h-44' : 'w-20 h-28'
                    } object-cover shrink-0 bg-[#211b11]`}
                  />

                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    {isEditing ? (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] tracking-wider uppercase text-[#c6a15b]">
                            Editing Look #{String(product.id).padStart(2, '0')}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[10px] uppercase tracking-wider text-[#b3a17f] mb-1">
                              Product Name
                            </label>
                            <input
                              type="text"
                              maxLength={BLUEPRINT_LIMITS.NAME_MAX}
                              value={editDraft.name}
                              onChange={(e) =>
                                setEditDraft((d) => ({ ...d, name: e.target.value }))
                              }
                              placeholder="Product name"
                              className="w-full bg-[#0b0b0a] border border-[#382e1e] focus:border-[#c6a15b] px-3 py-2 text-sm text-[#f2e8d4] outline-none"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] uppercase tracking-wider text-[#b3a17f] mb-1">
                              Amount (₦) — leave blank for &ldquo;Price on request&rdquo;
                            </label>
                            <input
                              type="number"
                              min="0"
                              max={BLUEPRINT_LIMITS.PRICE_MAX}
                              value={editDraft.price}
                              onChange={(e) =>
                                setEditDraft((d) => ({ ...d, price: e.target.value }))
                              }
                              placeholder="e.g. 75000"
                              className="w-full bg-[#0b0b0a] border border-[#382e1e] focus:border-[#c6a15b] px-3 py-2 text-sm text-[#f2e8d4] outline-none tabular-nums"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[10px] uppercase tracking-wider text-[#b3a17f] mb-1">
                            Description
                          </label>
                          <textarea
                            rows={2}
                            maxLength={BLUEPRINT_LIMITS.NOTE_MAX}
                            value={editDraft.note}
                            onChange={(e) => setEditDraft((d) => ({ ...d, note: e.target.value }))}
                            placeholder="Describe fabric, silhouette, or styling details"
                            className="w-full bg-[#0b0b0a] border border-[#382e1e] focus:border-[#c6a15b] px-3 py-2 text-xs text-[#f2e8d4] outline-none resize-y"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[10px] uppercase tracking-wider text-[#b3a17f] mb-1">
                              Category
                            </label>
                            <select
                              value={editDraft.category}
                              onChange={(e) =>
                                setEditDraft((d) => ({ ...d, category: e.target.value }))
                              }
                              className="w-full bg-[#0b0b0a] border border-[#382e1e] focus:border-[#c6a15b] px-3 py-2 text-xs text-[#f2e8d4] outline-none"
                            >
                              {ALLOWED_CATEGORIES.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-[10px] uppercase tracking-wider text-[#b3a17f] mb-1">
                              Available Sizes
                            </label>
                            <input
                              type="text"
                              maxLength={BLUEPRINT_LIMITS.SIZES_MAX}
                              value={editDraft.sizes}
                              onChange={(e) =>
                                setEditDraft((d) => ({ ...d, sizes: e.target.value }))
                              }
                              placeholder="e.g. 10–14"
                              className="w-full bg-[#0b0b0a] border border-[#382e1e] focus:border-[#c6a15b] px-3 py-2 text-xs text-[#f2e8d4] outline-none"
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            type="button"
                            disabled={savingEdit}
                            onClick={() => void handleSaveEdit(product)}
                            className="px-4 py-2 bg-[#c6a15b] text-[#100d07] text-xs font-semibold rounded-sm min-h-[40px]"
                          >
                            {savingEdit ? 'Saving...' : 'Save Changes'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="px-4 py-2 border border-[#403522] text-[#b3a17f] text-xs rounded-sm min-h-[40px]"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div>
                          <div className="text-[10px] tracking-wider uppercase text-[#c6a15b]">
                            {String(product.id).padStart(2, '0')} · {product.category}
                          </div>
                          <h3 className="font-serif text-base text-[#f2e8d4] truncate mt-0.5">
                            {product.name}
                          </h3>
                          <p className="text-[11px] text-[#9b8d72] line-clamp-2 mt-0.5">
                            {product.note}
                          </p>
                          <p className="text-xs text-[#c6a15b] mt-1 tabular-nums font-medium">
                            {formatPrice(product.price)}
                            {product.sizes ? ` · Sizes ${product.sizes}` : ''}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 pt-3">
                          <button
                            type="button"
                            onClick={() => startEdit(product)}
                            className="inline-flex items-center gap-1.5 text-[11px] text-[#c6a15b] hover:text-[#dfbd7b] py-1.5 px-3 border border-[#382e1e] rounded-sm min-h-[36px]"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Edit details</span>
                          </button>

                          {confirmDeleteId === product.id ? (
                            <div className="flex items-center gap-1.5 ml-auto">
                              <button
                                type="button"
                                disabled={deletingId === product.id}
                                onClick={() => void handleDelete(product)}
                                className="px-2.5 py-1.5 bg-[#7f1d1d] text-[#fecaca] text-[10px] rounded-sm min-h-[34px]"
                              >
                                {deletingId === product.id ? 'Removing...' : 'Confirm'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2.5 py-1.5 text-[#8e8067] text-[10px] min-h-[34px]"
                              >
                                Keep
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(product.id)}
                              className="inline-flex items-center gap-1 text-[11px] text-[#8e8067] hover:text-[#f87171] py-1.5 px-2 ml-auto min-h-[36px]"
                              aria-label={`Delete ${product.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
