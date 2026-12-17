"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, X, Loader2, Eye, EyeOff, Plus, Trash2, UploadCloud, Edit2, Package, Crop, RotateCcw, Check, ZoomIn, ZoomOut } from "lucide-react";
import Cropper from "cropperjs";
import "cropperjs/dist/cropper.css";
import { toast } from "sonner";

const parseXYPosition = (pos?: string | null): { x: number; y: number } => {
  if (!pos) return { x: 50, y: 50 };
  const parts = pos.trim().split(/\s+/);
  const parseVal = (s?: string) => {
    const parsed = s ? parseFloat(s) : NaN;
    return Number.isNaN(parsed) ? 50 : Math.max(0, Math.min(100, Math.round(parsed)));
  };
  if (parts.length === 1) {
    return { x: 50, y: parseVal(parts[0]) };
  }
  return { x: parseVal(parts[0]), y: parseVal(parts[1]) };
};

const MenuFormModal = ({
  formData, setFormData, onClose, onSubmit, editingId,
  categories, fileInputRef, handleImageChange, loading,
}: any) => {
  const isMobile = typeof window !== "undefined" && window.innerWidth < 768;
  const [isDragging, setIsDragging] = useState(false);
  const [isBannerDragging, setIsBannerDragging] = useState(false);
  const [cropTarget, setCropTarget] = useState<"product" | "banner" | null>(null);
  const cropImgRef = useRef<HTMLImageElement | null>(null);
  const cropperRef = useRef<Cropper | null>(null);
  const bannerFileInputRef = useRef<HTMLInputElement | null>(null);

  const { x: xPos, y: yPos } = parseXYPosition(formData.image_position);
  const activePosition = formData.image_position || "50% 50%";
  const zoomValue = Math.max(0.5, Math.min(2, Number(formData.image_zoom) || 1));

  const { x: bannerXPos, y: bannerYPos } = parseXYPosition(formData.banner_image_position);
  const activeBannerPosition = formData.banner_image_position || "50% 50%";
  const bannerZoomValue = Math.max(0.5, Math.min(2, Number(formData.banner_image_zoom) || 1));
  const effectiveBannerPreview = formData.banner_preview_url || formData.previewUrl;

  useEffect(() => {
    if (!cropTarget || !cropImgRef.current) return;
    const instance = new Cropper(cropImgRef.current, {
      aspectRatio: cropTarget === "banner" ? 16 / 9 : 4 / 3,
      viewMode: 0,
      autoCropArea: 1,
      responsive: true,
      background: false,
      guides: true,
      center: true,
      zoomable: true,
      zoomOnWheel: true,
      wheelZoomRatio: 0.1,
    });
    cropperRef.current = instance;
    return () => {
      instance.destroy();
      cropperRef.current = null;
    };
  }, [cropTarget]);

  const handleApplyCrop = () => {
    if (!cropperRef.current || !cropTarget) return;
    const isBanner = cropTarget === "banner";
    try {
      const canvas = cropperRef.current.getCroppedCanvas({
        width: isBanner ? 1600 : 1200,
        height: 900,
        imageSmoothingQuality: "high",
      });
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            toast.error("Could not generate cropped image.");
            return;
          }
          const croppedFile = new File(
            [blob],
            `${isBanner ? "banner" : "dish"}-${Date.now()}.jpg`,
            { type: "image/jpeg" }
          );
          if (isBanner) {
            setFormData((prev: any) => ({
              ...prev,
              banner_image: croppedFile,
              banner_preview_url: URL.createObjectURL(croppedFile),
              banner_image_position: "50% 50%",
              banner_image_zoom: 1,
            }));
          } else {
            setFormData((prev: any) => ({
              ...prev,
              image: croppedFile,
              previewUrl: URL.createObjectURL(croppedFile),
              image_position: "50% 50%",
              image_zoom: 1,
            }));
          }
          setCropTarget(null);
          toast.success(
            isBanner
              ? "Banner image cropped to 16:9!"
              : "Image cropped to 4:3 card ratio!"
          );
        },
        "image/jpeg",
        0.92
      );
    } catch {
      toast.error("Unable to crop this remote image due to browser CORS. Please upload a local file to crop.");
      setCropTarget(null);
    }
  };

  const MAX_CHARS = 150;
  const currentChars = formData.description ? formData.description.length : 0;

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = "unset"; };
  }, []);

  // 🌟 Copy-Paste Image Logic
  useEffect(() => {
    const handleGlobalPaste = (e: ClipboardEvent) => {
      if (loading) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      const file = e.clipboardData?.files?.[0];
      if (file && file.type.startsWith("image/")) {
        setFormData((prev: any) => ({ ...prev, image: file, previewUrl: URL.createObjectURL(file) }));
      }
    };
    window.addEventListener("paste", handleGlobalPaste);
    return () => window.removeEventListener("paste", handleGlobalPaste);
  }, [loading, setFormData]);

  const stopScrollChange = (e: any) => e.target.blur();

  let isPriceInvalid = false;
  if (formData.has_variants) {
    isPriceInvalid = formData.variants.some((v: any) => v.offer_price && Number(v.offer_price) > Number(v.actual_price));
  } else {
    isPriceInvalid = formData.offer_price && Number(formData.offer_price) > Number(formData.actual_price);
  }

  // 🟢 Custom Theme Classes
  const inputClass = "w-full bg-transparent border border-brand-gold/40 rounded-xl px-4 py-3 text-xs font-semibold text-white outline-none focus:border-brand-gold transition-all placeholder:text-brand-cream/40 disabled:opacity-50";
  const labelClass = "text-[9px] font-black text-brand-gold uppercase tracking-widest ml-1 mb-1.5 block";
  
  const sectionOptions = [
    { label: "All", value: "ALL" },
    { label: "Banner", value: "BANNER" },
    { label: "Combo Menu", value: "COMBO MENU" },
    { label: "Best Seller", value: "BEST SELLER" },
    { label: "Today's Special", value: "TODAY'S SPECIAL" },
    { label: "Others", value: "OTHERS" },
  ];

  const handleAddVariant = () => {
    const currentVariants = Array.isArray(formData.variants) ? formData.variants : [];
    setFormData({ 
      ...formData, 
      variants: [
        ...currentVariants, 
        { size_name: "", actual_price: "", offer_price: "", packing_charge: "", is_available: true }
      ] 
    });
  };
  
  const handleRemoveVariant = (index: number) => {
    const currentVariants = Array.isArray(formData.variants) ? formData.variants : [];
    setFormData({ 
      ...formData, 
      variants: currentVariants.filter((_: any, i: number) => i !== index) 
    });
  };
  
  const handleVariantChange = (index: number, field: string, value: any) => {
    const currentVariants = Array.isArray(formData.variants) ? [...formData.variants] : [];
    if (currentVariants[index]) {
      currentVariants[index] = { ...currentVariants[index], [field]: value };
      setFormData({ ...formData, variants: currentVariants });
    }
  };

  // 🌟 Drag & Drop Logic
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (loading) return;
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith("image/")) {
      setFormData({ ...formData, image: file, previewUrl: URL.createObjectURL(file) });
    }
  };

  // 🌟 Remove Image Logic
  const handleRemoveImage = (e: React.MouseEvent) => {
    e.stopPropagation(); // ക്ലിക്ക് ചെയ്യുമ്പോൾ അപ്‌ലോഡ് വിൻഡോ വരാതിരിക്കാൻ
    if (loading) return;
    setFormData({ ...formData, image: null, previewUrl: null });
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  return (
    <div className="fixed inset-0 z-[2000] flex items-end md:items-center justify-center p-0 md:p-4">
      
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        onClick={!loading ? onClose : undefined}
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
      />

      <motion.div
        initial={isMobile ? { y: "100%" } : { opacity: 0, y: 20 }}
        animate={{ y: 0, opacity: 1 }}
        exit={isMobile ? { y: "100%" } : { opacity: 0, y: 20 }}
        className="relative bg-brand-green-dark border border-brand-gold/60 w-full md:max-w-4xl rounded-t-[2rem] md:rounded-2xl shadow-2xl flex flex-col max-h-[92vh] md:max-h-[90vh] overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-brand-gold/20 flex items-center justify-between shrink-0">
          <h2 className="text-base md:text-lg font-black text-brand-gold uppercase tracking-widest font-serif">
            {editingId ? "Edit Menu Item" : "Add New Item"}
          </h2>
          <button disabled={loading} onClick={onClose} className="p-1.5 hover:bg-white/10 rounded-full transition-colors text-brand-gold disabled:opacity-30">
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 md:p-8 custom-scrollbar overscroll-contain will-change-transform">
          <form id="product-form" onSubmit={onSubmit}>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
              
              {/* Left Side: Images & Dietary */}
              <div className="md:col-span-4 space-y-6 md:sticky md:top-0 h-fit">
                
                <div className="space-y-2.5">
                  <label className={labelClass}>Product Image (4:3 Card Ratio)</label>
                  <div
                    onClick={() => !loading && fileInputRef.current?.click()}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    className={`relative aspect-[4/3] rounded-2xl border border-dashed transition-all duration-300 flex flex-col items-center justify-center cursor-pointer overflow-hidden group ${
                      isDragging ? "border-brand-gold bg-brand-gold/20 scale-[1.02]" : "border-brand-gold bg-transparent hover:bg-white/5"
                    }`}
                  >
                    {formData.previewUrl ? (
                      <>
                        <img
                          src={formData.previewUrl}
                          loading="lazy"
                          decoding="async"
                          style={{
                            objectPosition: activePosition,
                            transform: zoomValue !== 1 ? `scale(${zoomValue})` : undefined,
                            transformOrigin: activePosition,
                          }}
                          className="w-full h-full object-cover"
                          alt="Preview"
                        />

                        {/* Crop Button (Top Left) */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!loading) setCropTarget("product");
                          }}
                          disabled={loading}
                          className="absolute top-2 left-2 bg-brand-green-dark/90 text-brand-gold border border-brand-gold/60 px-2.5 py-1.5 rounded-full hover:bg-brand-gold hover:text-brand-green-dark transition-colors shadow-lg z-20 flex items-center gap-1 text-[9px] font-black uppercase tracking-wider"
                          title="Crop Image to 4:3"
                        >
                          <Crop size={12} />
                          <span>Crop 4:3</span>
                        </button>
                        
                        {/* 🌟 Static Remove Button (Top Right) */}
                        <button
                          type="button"
                          onClick={handleRemoveImage}
                          disabled={loading}
                          className="absolute top-2 right-2 bg-red-500 text-white p-1.5 rounded-full hover:bg-red-600 transition-colors shadow-lg z-20"
                          title="Remove Image"
                        >
                          <X size={14} strokeWidth={3} />
                        </button>

                        <div className="absolute inset-0 bg-brand-green-dark/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-10 pointer-events-none">
                           <Edit2 size={24} className="text-brand-gold" />
                        </div>
                      </>
                    ) : (
                      <div className="text-center p-4 opacity-80 pointer-events-none">
                        <UploadCloud size={32} className={`mx-auto mb-2 transition-colors ${isDragging ? "text-white" : "text-brand-gold"}`} />
                        <p className={`text-[10px] font-black uppercase tracking-widest ${isDragging ? "text-white" : "text-brand-gold"}`}>
                          {isDragging ? "Drop Image Here" : "Upload Photo"}
                        </p>
                        <p className="text-[7px] text-brand-gold/60 uppercase tracking-widest mt-1">or Drag & Drop / Paste</p>
                      </div>
                    )}
                    <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={(e) => handleImageChange(e, "product")} disabled={loading} />
                  </div>

                  {/* Focal Point (Horizontal + Vertical) & Zoom Control + Live Card Preview */}
                  {formData.previewUrl && (
                    <div className="bg-black/20 border border-brand-gold/25 rounded-xl p-3 space-y-3">
                      {/* Horizontal (Left / Right) */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label htmlFor="focal-x-slider" className="text-[9px] font-black text-brand-gold uppercase tracking-widest">
                            Horizontal (Left / Right)
                          </label>
                          <span className="text-[10px] font-bold text-brand-cream/80 tabular-nums">
                            X: {xPos}%
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          {[
                            { label: "Left", val: 15 },
                            { label: "Center", val: 50 },
                            { label: "Right", val: 85 },
                          ].map((preset) => {
                            const isActive = Math.abs(xPos - preset.val) <= 5;
                            return (
                              <button
                                key={preset.label}
                                type="button"
                                disabled={loading}
                                onClick={() =>
                                  setFormData({ ...formData, image_position: `${preset.val}% ${yPos}%` })
                                }
                                className={`py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all border ${
                                  isActive
                                    ? "bg-brand-gold text-brand-green-dark border-brand-gold shadow-sm"
                                    : "bg-transparent text-brand-cream/80 border-brand-gold/30 hover:bg-white/10"
                                }`}
                              >
                                {preset.label}
                              </button>
                            );
                          })}
                        </div>
                        <input
                          id="focal-x-slider"
                          type="range"
                          min={0}
                          max={100}
                          step={1}
                          disabled={loading}
                          value={xPos}
                          aria-label="Horizontal image focal point"
                          aria-valuetext={`${xPos}% from left`}
                          onChange={(e) =>
                            setFormData({ ...formData, image_position: `${e.target.value}% ${yPos}%` })
                          }
                          className="w-full h-2 cursor-pointer accent-brand-gold focus-visible:outline-2 focus-visible:outline-brand-gold focus-visible:outline-offset-2 rounded-lg"
                        />
                      </div>

                      {/* Vertical (Top / Bottom) */}
                      <div className="pt-1.5 border-t border-brand-gold/15 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label htmlFor="focal-y-slider" className="text-[9px] font-black text-brand-gold uppercase tracking-widest">
                            Vertical (Top / Bottom)
                          </label>
                          <span className="text-[10px] font-bold text-brand-cream/80 tabular-nums">
                            Y: {yPos}%
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-1.5">
                          {[
                            { label: "Top", val: 15 },
                            { label: "Center", val: 50 },
                            { label: "Bottom", val: 85 },
                          ].map((preset) => {
                            const isActive = Math.abs(yPos - preset.val) <= 5;
                            return (
                              <button
                                key={preset.label}
                                type="button"
                                disabled={loading}
                                onClick={() =>
                                  setFormData({ ...formData, image_position: `${xPos}% ${preset.val}%` })
                                }
                                className={`py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all border ${
                                  isActive
                                    ? "bg-brand-gold text-brand-green-dark border-brand-gold shadow-sm"
                                    : "bg-transparent text-brand-cream/80 border-brand-gold/30 hover:bg-white/10"
                                }`}
                              >
                                {preset.label}
                              </button>
                            );
                          })}
                        </div>

                        <input
                          id="focal-y-slider"
                          type="range"
                          min={0}
                          max={100}
                          step={1}
                          disabled={loading}
                          value={yPos}
                          aria-label="Vertical image focal point"
                          aria-valuetext={`${yPos}% from top`}
                          onChange={(e) =>
                            setFormData({ ...formData, image_position: `${xPos}% ${e.target.value}%` })
                          }
                          className="w-full h-2 cursor-pointer accent-brand-gold focus-visible:outline-2 focus-visible:outline-brand-gold focus-visible:outline-offset-2 rounded-lg"
                        />
                      </div>

                      {/* Zoom In / Out Controls (0.50x to 2.00x) */}
                      <div className="pt-1.5 border-t border-brand-gold/15 space-y-2">
                        <div className="flex items-center justify-between">
                          <label htmlFor="image-zoom-slider" className="text-[9px] font-black text-brand-gold uppercase tracking-widest">
                            Zoom (Out / In)
                          </label>
                          <span className="text-[10px] font-bold text-brand-cream/80 tabular-nums">
                            {zoomValue.toFixed(2)}x
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={loading || zoomValue <= 0.5}
                            onClick={() =>
                              setFormData({ ...formData, image_zoom: Math.max(0.5, Number((zoomValue - 0.1).toFixed(2))) })
                            }
                            aria-label="Zoom out"
                            className="p-1.5 rounded-lg border border-brand-gold/30 text-brand-cream hover:bg-white/10 disabled:opacity-40 transition-colors"
                          >
                            <ZoomOut size={13} />
                          </button>
                          <input
                            id="image-zoom-slider"
                            type="range"
                            min={0.5}
                            max={2}
                            step={0.05}
                            disabled={loading}
                            value={zoomValue}
                            aria-label="Image zoom level"
                            aria-valuetext={`${zoomValue.toFixed(2)}x`}
                            onChange={(e) =>
                              setFormData({ ...formData, image_zoom: Number(e.target.value) })
                            }
                            className="flex-1 h-2 cursor-pointer accent-brand-gold focus-visible:outline-2 focus-visible:outline-brand-gold focus-visible:outline-offset-2 rounded-lg"
                          />
                          <button
                            type="button"
                            disabled={loading || zoomValue >= 2}
                            onClick={() =>
                              setFormData({ ...formData, image_zoom: Math.min(2, Number((zoomValue + 0.1).toFixed(2))) })
                            }
                            aria-label="Zoom in"
                            className="p-1.5 rounded-lg border border-brand-gold/30 text-brand-cream hover:bg-white/10 disabled:opacity-40 transition-colors"
                          >
                            <ZoomIn size={13} />
                          </button>
                          {zoomValue !== 1 && (
                            <button
                              type="button"
                              disabled={loading}
                              onClick={() => setFormData({ ...formData, image_zoom: 1 })}
                              className="px-2 py-1 rounded-lg border border-brand-gold/30 text-[8px] font-black uppercase text-brand-gold hover:bg-white/10 transition-colors"
                            >
                              1x
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="pt-1 border-t border-brand-gold/15">
                        <p className="text-[8px] font-bold uppercase tracking-widest text-brand-cream/60 mb-1.5">
                          Live Menu Card Preview
                        </p>
                        <div className="rounded-xl overflow-hidden bg-white border border-gray-200 shadow-sm">
                          <div className="aspect-[4/3] w-full overflow-hidden bg-gray-100">
                            <img
                              src={formData.previewUrl}
                              alt="Card preview"
                              style={{
                                objectPosition: activePosition,
                                transform: zoomValue !== 1 ? `scale(${zoomValue})` : undefined,
                                transformOrigin: activePosition,
                              }}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="px-2.5 py-2 flex items-center justify-between gap-2">
                            <span className="text-[10px] font-black text-brand-green-dark truncate">
                              {formData.name || "Dish Name"}
                            </span>
                            <span className="text-[8px] font-bold uppercase text-brand-gold shrink-0">
                              {categories?.find((c: any) => String(c.id) === String(formData.category))?.name || "Category"}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Dedicated Hero Banner Settings (Only when section === "BANNER") */}
                {formData.section === "BANNER" && (
                  <div className="bg-black/25 border border-brand-gold/40 rounded-2xl p-3.5 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-black text-brand-gold uppercase tracking-widest">
                        Hero Banner Settings
                      </span>
                      <span className="text-[8px] font-bold text-brand-cream/60 uppercase">
                        16:9 Wide Curve
                      </span>
                    </div>

                    {/* Optional Separate Banner Image Upload */}
                    <div
                      onClick={() => !loading && bannerFileInputRef.current?.click()}
                      onDragOver={(e) => { e.preventDefault(); setIsBannerDragging(true); }}
                      onDragLeave={(e) => { e.preventDefault(); setIsBannerDragging(false); }}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsBannerDragging(false);
                        if (loading) return;
                        const file = e.dataTransfer.files?.[0];
                        if (file && file.type.startsWith("image/")) {
                          setFormData({
                            ...formData,
                            banner_image: file,
                            banner_preview_url: URL.createObjectURL(file),
                            banner_image_position: "50% 50%",
                            banner_image_zoom: 1,
                          });
                        }
                      }}
                      className={`relative aspect-video rounded-xl border border-dashed transition-all flex flex-col items-center justify-center cursor-pointer overflow-hidden group ${
                        isBannerDragging ? "border-brand-gold bg-brand-gold/20" : "border-brand-gold/50 hover:bg-white/5"
                      }`}
                    >
                      {effectiveBannerPreview ? (
                        <>
                          <img
                            src={effectiveBannerPreview}
                            alt="Banner preview"
                            style={{
                              objectPosition: activeBannerPosition,
                              transform: bannerZoomValue !== 1 ? `scale(${bannerZoomValue})` : undefined,
                              transformOrigin: activeBannerPosition,
                            }}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!loading) setCropTarget("banner");
                            }}
                            disabled={loading}
                            className="absolute top-2 left-2 bg-brand-green-dark/90 text-brand-gold border border-brand-gold/60 px-2 py-1 rounded-full hover:bg-brand-gold hover:text-brand-green-dark transition-colors shadow-lg z-20 flex items-center gap-1 text-[8px] font-black uppercase"
                          >
                            <Crop size={11} />
                            <span>Crop 16:9</span>
                          </button>
                          {formData.banner_preview_url && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (!loading) {
                                  setFormData({ ...formData, banner_image: null, banner_preview_url: null });
                                  if (bannerFileInputRef.current) bannerFileInputRef.current.value = "";
                                }
                              }}
                              disabled={loading}
                              className="absolute top-2 right-2 bg-red-500 text-white p-1 rounded-full hover:bg-red-600 transition-colors shadow-lg z-20"
                              title="Remove separate banner photo (fallback to Product Image)"
                            >
                              <X size={12} strokeWidth={3} />
                            </button>
                          )}
                        </>
                      ) : (
                        <div className="text-center p-3 opacity-80 pointer-events-none">
                          <UploadCloud size={22} className="mx-auto mb-1 text-brand-gold" />
                          <p className="text-[9px] font-black uppercase text-brand-gold">Optional Banner Photo</p>
                          <p className="text-[7px] text-brand-cream/60">Uses Product Image if empty</p>
                        </div>
                      )}
                      <input
                        type="file"
                        ref={bannerFileInputRef}
                        className="hidden"
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            setFormData({
                              ...formData,
                              banner_image: file,
                              banner_preview_url: URL.createObjectURL(file),
                              banner_image_position: "50% 50%",
                              banner_image_zoom: 1,
                            });
                          }
                        }}
                        disabled={loading}
                      />
                    </div>

                    {effectiveBannerPreview && (
                      <>
                        {/* Banner Horizontal X */}
                        <div className="space-y-1">
                          <div className="flex items-center justify-between">
                            <label htmlFor="banner-x-slider" className="text-[8px] font-black text-brand-gold uppercase tracking-widest">
                              Banner Horizontal
                            </label>
                            <span className="text-[9px] font-bold text-brand-cream/80 tabular-nums">X: {bannerXPos}%</span>
                          </div>
                          <input
                            id="banner-x-slider"
                            type="range"
                            min={0}
                            max={100}
                            step={1}
                            disabled={loading}
                            value={bannerXPos}
                            onChange={(e) =>
                              setFormData({ ...formData, banner_image_position: `${e.target.value}% ${bannerYPos}%` })
                            }
                            className="w-full h-1.5 cursor-pointer accent-brand-gold rounded-lg"
                          />
                        </div>

                        {/* Banner Vertical Y */}
                        <div className="space-y-1">
                          <div className="flex items-center justify-between">
                            <label htmlFor="banner-y-slider" className="text-[8px] font-black text-brand-gold uppercase tracking-widest">
                              Banner Vertical
                            </label>
                            <span className="text-[9px] font-bold text-brand-cream/80 tabular-nums">Y: {bannerYPos}%</span>
                          </div>
                          <input
                            id="banner-y-slider"
                            type="range"
                            min={0}
                            max={100}
                            step={1}
                            disabled={loading}
                            value={bannerYPos}
                            onChange={(e) =>
                              setFormData({ ...formData, banner_image_position: `${bannerXPos}% ${e.target.value}%` })
                            }
                            className="w-full h-1.5 cursor-pointer accent-brand-gold rounded-lg"
                          />
                        </div>

                        {/* Banner Zoom */}
                        <div className="space-y-1">
                          <div className="flex items-center justify-between">
                            <label htmlFor="banner-zoom-slider" className="text-[8px] font-black text-brand-gold uppercase tracking-widest">
                              Banner Zoom
                            </label>
                            <span className="text-[9px] font-bold text-brand-cream/80 tabular-nums">{bannerZoomValue.toFixed(2)}x</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={loading || bannerZoomValue <= 0.5}
                              onClick={() =>
                                setFormData({ ...formData, banner_image_zoom: Math.max(0.5, Number((bannerZoomValue - 0.1).toFixed(2))) })
                              }
                              className="p-1 rounded border border-brand-gold/30 text-brand-cream hover:bg-white/10 disabled:opacity-40"
                            >
                              <ZoomOut size={11} />
                            </button>
                            <input
                              id="banner-zoom-slider"
                              type="range"
                              min={0.5}
                              max={2}
                              step={0.05}
                              disabled={loading}
                              value={bannerZoomValue}
                              onChange={(e) =>
                                setFormData({ ...formData, banner_image_zoom: Number(e.target.value) })
                              }
                              className="flex-1 h-1.5 cursor-pointer accent-brand-gold rounded-lg"
                            />
                            <button
                              type="button"
                              disabled={loading || bannerZoomValue >= 2}
                              onClick={() =>
                                setFormData({ ...formData, banner_image_zoom: Math.min(2, Number((bannerZoomValue + 0.1).toFixed(2))) })
                              }
                              className="p-1 rounded border border-brand-gold/30 text-brand-cream hover:bg-white/10 disabled:opacity-40"
                            >
                              <ZoomIn size={11} />
                            </button>
                          </div>
                        </div>

                        {/* Live Hero Banner Preview */}
                        <div className="pt-1 border-t border-brand-gold/15">
                          <p className="text-[8px] font-bold uppercase tracking-widest text-brand-cream/60 mb-1.5">
                            Live Hero Banner Preview
                          </p>
                          <div className="relative h-24 w-full rounded-xl overflow-hidden bg-[#FBF6EC] border border-brand-gold/30 flex items-center">
                            <div className="w-[48%] pl-2.5 pr-1 z-10">
                              <p className="text-[6px] font-bold uppercase text-brand-gold truncate">
                                {categories?.find((c: any) => String(c.id) === String(formData.category))?.name || "CATEGORY"}
                              </p>
                              <p className="text-[9px] font-black text-brand-green-dark leading-tight line-clamp-2">
                                {formData.name || "Dish Name"}
                              </p>
                              <span className="inline-block mt-1 bg-brand-green-dark text-white text-[5px] font-bold uppercase px-2 py-0.5 rounded-full">
                                Order Now
                              </span>
                            </div>
                            <div
                              className="w-[52%] h-full bg-brand-green-dark overflow-hidden"
                              style={{
                                borderTopLeftRadius: "120px",
                                borderBottomLeftRadius: "120px",
                                borderLeft: "2px solid var(--brand-gold)",
                              }}
                            >
                              <img
                                src={effectiveBannerPreview}
                                alt="Hero banner preview"
                                style={{
                                  objectPosition: activeBannerPosition,
                                  transform: bannerZoomValue !== 1 ? `scale(${bannerZoomValue})` : undefined,
                                  transformOrigin: activeBannerPosition,
                                }}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                )}

                <div className="space-y-2">
                  <label className={labelClass}>Dietary Type</label>
                  <div className="grid grid-cols-2 p-1 bg-black/20 rounded-xl gap-1 border border-brand-gold/20">
                    <button
                      disabled={loading} type="button"
                      onClick={() => setFormData({ ...formData, dietary_preference: "VEG" })}
                      className={`py-2.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                        formData.dietary_preference === "VEG" ? "bg-brand-gold text-brand-green-dark shadow-md" : "text-brand-cream hover:bg-white/10"
                      }`}
                    >Veg</button>
                    <button
                      disabled={loading} type="button"
                      onClick={() => setFormData({ ...formData, dietary_preference: "NON-VEG" })}
                      className={`py-2.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                        formData.dietary_preference === "NON-VEG" ? "bg-red-600 text-white shadow-md" : "text-brand-cream hover:bg-white/10"
                      }`}
                    >Non-Veg</button>
                  </div>
                </div>
              </div>

              {/* Right Side: Details */}
              <div className="md:col-span-8 space-y-5">
                
                {/* Toggles */}
                <div className="flex flex-wrap justify-between items-center gap-3 bg-black/10 p-3 rounded-xl border border-brand-gold/10">
                  <div
                    onClick={() => {
                      if (!loading) {
                        const willHaveVariants = !formData.has_variants;
                        const existingActual = formData.actual_price || "";
                        const existingOffer = formData.offer_price || "";

                        // 🌟 Variants Mode ON ആക്കുമ്പോൾ മാത്രം ടെംപ്ലേറ്റ് നൽകുക, OFF ആക്കുമ്പോൾ variants ശൂന്യമാക്കുക
                        const updatedVariants = willHaveVariants
                          ? (Array.isArray(formData.variants) && formData.variants.length > 0
                              ? formData.variants
                              : [
                                  { size_name: "Qtr", actual_price: existingActual, offer_price: existingOffer, is_available: true },
                                  { size_name: "Half", actual_price: "", offer_price: "", is_available: true },
                                  { size_name: "Full", actual_price: "", offer_price: "", is_available: true }
                                ])
                          : [];

                        setFormData({
                          ...formData,
                          has_variants: willHaveVariants,
                          variants: updatedVariants,
                        });
                      }
                    }}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg border transition-all cursor-pointer ${
                      formData.has_variants ? "border-brand-gold bg-brand-gold/10" : "border-brand-gold/30"
                    }`}
                  >
                    <div className={`relative w-8 h-4 rounded-full transition-colors ${formData.has_variants ? "bg-brand-gold" : "bg-gray-600"}`}>
                      <div className={`absolute top-0.5 w-3 h-3 bg-brand-green-dark rounded-full transition-all ${formData.has_variants ? "right-0.5" : "left-0.5"}`} />
                    </div>
                    <span className={`text-[10px] font-black uppercase tracking-widest ${formData.has_variants ? "text-brand-gold" : "text-gray-400"}`}>
                      Variants Mode
                    </span>
                  </div>

                  <div
                    onClick={() => !loading && setFormData({ ...formData, is_available: !formData.is_available })}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg border transition-all cursor-pointer ${
                      formData.is_available ? "border-green-500/50 bg-green-500/10" : "border-brand-gold/30"
                    }`}
                  >
                    {formData.is_available ? <Eye size={14} className="text-green-400" /> : <EyeOff size={14} className="text-gray-400" />}
                    <span className={`text-[10px] font-black uppercase tracking-widest ${formData.is_available ? "text-green-400" : "text-gray-400"}`}>
                      {formData.is_available ? "Available" : "Hidden"}
                    </span>
                    <div className={`relative w-8 h-4 rounded-full transition-colors ${formData.is_available ? "bg-green-500" : "bg-gray-600"}`}>
                      <div className={`absolute top-0.5 w-3 h-3 bg-brand-green-dark rounded-full transition-all ${formData.is_available ? "right-0.5" : "left-0.5"}`} />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div className="space-y-1.5 relative">
                    <label className={labelClass}>Menu Section</label>
                    <select disabled={loading} className={`${inputClass} appearance-none`} required value={formData.section || "OTHERS"} onChange={(e) => setFormData({ ...formData, section: e.target.value })}>
                      {sectionOptions.map((opt) => (
                        <option key={opt.value} value={opt.value} className="bg-brand-green-dark text-white">{opt.label}</option>
                      ))}
                    </select>
                    <ChevronDown size={16} className="absolute right-4 top-9 text-brand-gold pointer-events-none" />
                  </div>
                  <div className="space-y-1.5 relative">
                    <label className={labelClass}>Category</label>
                    <select disabled={loading} className={`${inputClass} appearance-none`} required value={formData.category} onChange={(e) => setFormData({ ...formData, category: e.target.value })}>
                      <option value="" className="bg-brand-green-dark text-white">Select Category</option>
                      {categories.map((c: any) => (
                        <option key={c.id} value={c.id} className="bg-brand-green-dark text-white">{c.name}</option>
                      ))}
                    </select>
                    <ChevronDown size={16} className="absolute right-4 top-9 text-brand-gold pointer-events-none" />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className={labelClass}>Product Name</label>
                  <input disabled={loading} required placeholder="Enter item name..." className={inputClass} value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} />
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between items-end">
                    <label className={labelClass}>Description</label>
                    <span className={`text-[8px] font-black uppercase tracking-widest ${currentChars >= MAX_CHARS ? "text-red-400" : "text-brand-gold/60"}`}>
                      {currentChars} / {MAX_CHARS} Chars
                    </span>
                  </div>
                  <textarea 
                    disabled={loading} required maxLength={MAX_CHARS} placeholder="Short description..." 
                    className={`${inputClass} h-20 resize-none ${currentChars >= MAX_CHARS ? 'border-red-400 focus:border-red-500' : ''}`} 
                    value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} 
                  />
                </div>

                {/* Pricing / Variants */}
                <div>
                  {formData.has_variants ? (
                    <div className="space-y-3 bg-black/10 p-4 rounded-xl border border-brand-gold/20">
                      {formData.variants.map((variant: any, index: number) => {
                        const isVariantPriceInvalid = variant.offer_price && Number(variant.offer_price) > Number(variant.actual_price);
                        return (
                          <div key={index} className="flex flex-col gap-3 p-4 bg-brand-green-dark rounded-xl border border-brand-gold/30 relative group shadow-sm">
                            {formData.variants.length > 1 && (
                              <button type="button" onClick={() => handleRemoveVariant(index)} className="absolute -top-2.5 -right-2.5 bg-red-500 text-white p-1.5 rounded-full hover:bg-red-600 transition-colors shadow-md z-10">
                                <Trash2 size={12} />
                              </button>
                            )}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                              <div className="space-y-1.5">
                                <label className="text-[8px] font-bold text-brand-gold uppercase tracking-widest">Size/Name</label>
                                <input disabled={loading} required placeholder="e.g. FULL" className={`${inputClass} !py-2`} value={variant.size_name} onChange={(e) => handleVariantChange(index, "size_name", e.target.value)} />
                              </div>
                              <div className="space-y-1.5">
                                <label className="text-[8px] font-bold text-brand-gold uppercase tracking-widest">MRP (₹)</label>
                                <input disabled={loading} type="number" min="0" onWheel={stopScrollChange} required placeholder="0" className={`${inputClass} !py-2`} value={variant.actual_price} onChange={(e) => handleVariantChange(index, "actual_price", e.target.value)} />
                              </div>
                              <div className="space-y-1.5">
                                <label className="text-[8px] font-bold text-brand-gold uppercase tracking-widest">Offer Price (₹)</label>
                                <input disabled={loading} type="number" min="0" onWheel={stopScrollChange} placeholder="0" className={`${inputClass} !py-2 ${isVariantPriceInvalid ? "border-red-400 bg-red-900/20" : ""}`} value={variant.offer_price || ""} onChange={(e) => handleVariantChange(index, "offer_price", e.target.value)} />
                              </div>
                              <div className="space-y-1.5">
                                <label className="text-[8px] font-bold text-brand-gold uppercase tracking-widest">Packing (₹)</label>
                                <input disabled={loading} type="number" min="0" step="0.5" onWheel={stopScrollChange} placeholder="0" className={`${inputClass} !py-2`} value={variant.packing_charge ?? ""} onChange={(e) => handleVariantChange(index, "packing_charge", e.target.value)} />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                      <button type="button" onClick={handleAddVariant} className="flex w-full justify-center items-center gap-2 text-[10px] font-black uppercase tracking-widest text-brand-gold border border-brand-gold/40 hover:bg-brand-gold hover:text-brand-green-dark px-2 py-3 rounded-xl transition-colors">
                        <Plus size={14} /> Add Variant
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        <div className="space-y-1.5">
                          <label className={labelClass}>MRP (₹)</label>
                          <input disabled={loading} type="number" min="0" onWheel={stopScrollChange} required={!formData.has_variants} placeholder="0" className={inputClass} value={formData.actual_price} onChange={(e) => setFormData({ ...formData, actual_price: e.target.value })} />
                        </div>
                        <div className="space-y-1.5">
                          <label className={labelClass}>Offer Price (₹)</label>
                          <input disabled={loading} type="number" min="0" onWheel={stopScrollChange} placeholder="0" className={`${inputClass} ${isPriceInvalid ? "border-red-400 bg-red-900/20" : ""}`} value={formData.offer_price} onChange={(e) => setFormData({ ...formData, offer_price: e.target.value })} />
                          {isPriceInvalid && <p className="text-[8px] text-red-400 font-black uppercase ml-1 mt-1">Must be less than MRP</p>}
                        </div>
                      </div>

                      {/* 📦 Packing Charge (For items without variants) */}
                      <div className="space-y-1.5 bg-black/10 p-3.5 rounded-xl border border-brand-gold/20">
                        <div className="flex justify-between items-center">
                          <label className={`${labelClass} !mb-0 flex items-center gap-1.5`}>
                            <Package size={12} className="text-brand-gold" />
                            Packing Charge (₹)
                          </label>
                          <span className="text-[8px] font-bold text-brand-gold/70">
                            Default: ₹0 (Free)
                          </span>
                        </div>
                        <input
                          disabled={loading}
                          type="number"
                          min="0"
                          step="0.5"
                          onWheel={stopScrollChange}
                          placeholder="0"
                          className={inputClass}
                          value={formData.packing_charge ?? ""}
                          onChange={(e) =>
                            setFormData({ ...formData, packing_charge: e.target.value })
                          }
                        />
                        <p className="text-[8px] text-brand-cream/60 ml-1">
                          Enter packaging fee per item for takeaway/delivery (e.g. ₹10). Leave 0 if free.
                        </p>
                      </div>
                    </div>
                  )}
                </div>

              </div>
            </div>
          </form>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-brand-gold/20 flex gap-3 bg-black/20 shrink-0">
          <button disabled={loading} type="button" onClick={onClose} className="px-6 py-3.5 rounded-xl text-[10px] font-black uppercase tracking-widest text-brand-cream border border-brand-gold/40 hover:bg-white/10 transition-colors disabled:opacity-50">
            Cancel
          </button>
          <button
            disabled={loading || isPriceInvalid}
            form="product-form" type="submit"
            className="flex-1 bg-brand-gold text-brand-green-dark py-3.5 rounded-xl font-black uppercase text-[10px] tracking-widest shadow-lg flex items-center justify-center gap-2 hover:bg-[#e5c158] transition-all disabled:opacity-50"
          >
            {loading ? (
              <><Loader2 size={16} className="animate-spin" /><span>Saving...</span></>
            ) : (
              <span>{editingId ? "Update Item" : "Save New Item"}</span>
            )}
          </button>
        </div>

        {/* Interactive Cropper.js Overlay */}
        {cropTarget && (cropTarget === "banner" ? effectiveBannerPreview : formData.previewUrl) && (
          <div className="absolute inset-0 z-50 bg-brand-green-dark/98 flex flex-col">
            <div className="px-6 py-4 border-b border-brand-gold/20 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Crop size={18} className="text-brand-gold" />
                <h3 className="text-sm font-black text-brand-gold uppercase tracking-widest">
                  {cropTarget === "banner" ? "Crop Banner Image (16:9 Wide)" : "Crop Image (4:3 Menu Card)"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCropTarget(null)}
                className="p-1.5 hover:bg-white/10 rounded-full text-brand-gold transition-colors"
              >
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 min-h-0 p-4 flex items-center justify-center bg-black/50 overflow-hidden">
              <div className="w-full h-full max-h-[60vh] flex items-center justify-center">
                <img
                  ref={cropImgRef}
                  src={cropTarget === "banner" ? effectiveBannerPreview : formData.previewUrl}
                  alt="Crop target"
                  crossOrigin="anonymous"
                  className="max-w-full max-h-full block"
                />
              </div>
            </div>
            <div className="px-6 py-4 border-t border-brand-gold/20 flex flex-wrap items-center justify-between gap-3 bg-black/30 shrink-0">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => cropperRef.current?.zoom(-0.15)}
                  className="px-3.5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest text-brand-cream border border-brand-gold/40 hover:bg-white/10 transition-colors flex items-center gap-1.5"
                  title="Zoom Out"
                >
                  <ZoomOut size={14} />
                  <span>Zoom Out</span>
                </button>
                <button
                  type="button"
                  onClick={() => cropperRef.current?.zoom(0.15)}
                  className="px-3.5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest text-brand-cream border border-brand-gold/40 hover:bg-white/10 transition-colors flex items-center gap-1.5"
                  title="Zoom In"
                >
                  <ZoomIn size={14} />
                  <span>Zoom In</span>
                </button>
                <button
                  type="button"
                  onClick={() => cropperRef.current?.reset()}
                  className="px-3.5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest text-brand-cream border border-brand-gold/40 hover:bg-white/10 transition-colors flex items-center gap-1.5"
                >
                  <RotateCcw size={13} />
                  <span>Reset</span>
                </button>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setCropTarget(null)}
                  className="px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest text-brand-cream border border-brand-gold/40 hover:bg-white/10 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleApplyCrop}
                  className="px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest bg-brand-gold text-brand-green-dark hover:bg-[#e5c158] transition-colors flex items-center gap-1.5 shadow-lg"
                >
                  <Check size={14} strokeWidth={3} />
                  <span>Apply Crop</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
};

export default MenuFormModal;