import { useState, useEffect, useCallback, useRef } from "react";
import { motion } from "framer-motion";
import { 
  Palette, Upload, Check, RotateCcw, Image, ZoomIn, ZoomOut, Crop, RefreshCw
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import Cropper from "react-easy-crop";
import type { Area, Point } from "react-easy-crop";

const LOGO_SIZE = 256;

async function getCroppedImg(imageSrc: string, pixelCrop: Area): Promise<string> {
  const image = await createImage(imageSrc);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  
  if (!ctx) {
    throw new Error("No 2d context");
  }
  
  canvas.width = LOGO_SIZE;
  canvas.height = LOGO_SIZE;
  
  ctx.drawImage(
    image,
    pixelCrop.x,
    pixelCrop.y,
    pixelCrop.width,
    pixelCrop.height,
    0,
    0,
    LOGO_SIZE,
    LOGO_SIZE
  );
  
  return canvas.toDataURL("image/png");
}

function createImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new window.Image();
    image.addEventListener("load", () => resolve(image));
    image.addEventListener("error", (error) => reject(error));
    image.src = url;
  });
}

interface BrandSettings {
  companyName: string;
  primaryColor: string;
  accentColor: string;
  logo: string | null;
}

const defaultSettings: BrandSettings = {
  companyName: "Levelboard",
  primaryColor: "#7c3aed",
  accentColor: "#22c55e",
  logo: null,
};

const colorPresets = [
  { name: "Purple", primary: "#7c3aed", accent: "#22c55e" },
  { name: "Blue", primary: "#3b82f6", accent: "#f59e0b" },
  { name: "Green", primary: "#10b981", accent: "#6366f1" },
  { name: "Red", primary: "#ef4444", accent: "#14b8a6" },
  { name: "Orange", primary: "#f97316", accent: "#8b5cf6" },
];

export default function BrandingPage() {
  const { toast } = useToast();
  const [settings, setSettings] = useState<BrandSettings>(defaultSettings);
  const [hasChanges, setHasChanges] = useState(false);
  const [initialCompanyName, setInitialCompanyName] = useState<string>("");
  const [initialLogo, setInitialLogo] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [imageToCrop, setImageToCrop] = useState<string | null>(null);
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  
  const onCropComplete = useCallback((_croppedArea: Area, croppedAreaPixels: Area) => {
    setCroppedAreaPixels(croppedAreaPixels);
  }, []);
  
  const handleCropConfirm = async () => {
    if (!imageToCrop || !croppedAreaPixels) return;
    
    try {
      const croppedImage = await getCroppedImg(imageToCrop, croppedAreaPixels);
      updateSetting("logo", croppedImage);
      setCropModalOpen(false);
      URL.revokeObjectURL(imageToCrop);
      setImageToCrop(null);
      setCrop({ x: 0, y: 0 });
      setZoom(1);
      toast({
        title: "Logo cropped",
        description: `Your logo has been resized to ${LOGO_SIZE}x${LOGO_SIZE} pixels.`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to crop the image. Please try again.",
        variant: "destructive",
      });
    }
  };
  
  const handleCropCancel = () => {
    setCropModalOpen(false);
    if (imageToCrop) {
      URL.revokeObjectURL(imageToCrop);
      setImageToCrop(null);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    setCrop({ x: 0, y: 0 });
    setZoom(1);
  };

  // Fetch company data
  const { data: company } = useQuery<{ 
    id: string; 
    name: string; 
    logo?: string | null;
    primaryColor?: string | null;
    accentColor?: string | null;
  }>({
    queryKey: ["/api/company"],
  });

  // Track initial values for comparison
  const [initialPrimaryColor, setInitialPrimaryColor] = useState<string>("#7c3aed");
  const [initialAccentColor, setInitialAccentColor] = useState<string>("#22c55e");

  // Update settings when company data loads
  useEffect(() => {
    if (company) {
      setSettings(prev => ({ 
        ...prev, 
        companyName: company.name || prev.companyName,
        logo: company.logo || null,
        primaryColor: company.primaryColor || "#7c3aed",
        accentColor: company.accentColor || "#22c55e",
      }));
      setInitialCompanyName(company.name || "");
      setInitialLogo(company.logo || null);
      setInitialPrimaryColor(company.primaryColor || "#7c3aed");
      setInitialAccentColor(company.accentColor || "#22c55e");
    }
  }, [company]);

  // Apply colors dynamically when settings change
  useEffect(() => {
    const root = document.documentElement;
    // Convert hex to HSL for CSS custom properties
    const hexToHsl = (hex: string): string => {
      const r = parseInt(hex.slice(1, 3), 16) / 255;
      const g = parseInt(hex.slice(3, 5), 16) / 255;
      const b = parseInt(hex.slice(5, 7), 16) / 255;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      let h = 0, s = 0;
      const l = (max + min) / 2;
      if (max !== min) {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        switch (max) {
          case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
          case g: h = ((b - r) / d + 2) / 6; break;
          case b: h = ((r - g) / d + 4) / 6; break;
        }
      }
      return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
    };
    root.style.setProperty("--primary", hexToHsl(settings.primaryColor));
    root.style.setProperty("--accent", hexToHsl(settings.accentColor));
  }, [settings.primaryColor, settings.accentColor]);

  // Process logo file (shared between input and drag-drop)
  const processLogoFile = (file: File) => {
    // Validate file type
    if (!["image/png", "image/jpeg", "image/svg+xml"].includes(file.type)) {
      toast({
        title: "Invalid file type",
        description: "Logo must be PNG, JPG, or SVG",
        variant: "destructive",
      });
      return;
    }

    // Validate file size (2MB max)
    if (file.size > 2 * 1024 * 1024) {
      toast({
        title: "File too large",
        description: "Logo must be smaller than 2MB",
        variant: "destructive",
      });
      return;
    }

    // SVG files are vector, no need to crop - just convert to base64
    if (file.type === "image/svg+xml") {
      const reader = new FileReader();
      reader.onload = () => {
        const base64 = reader.result as string;
        updateSetting("logo", base64);
      };
      reader.readAsDataURL(file);
      return;
    }
    
    // For PNG/JPEG, open the crop modal with object URL
    const url = URL.createObjectURL(file);
    setImageToCrop(url);
    setCropModalOpen(true);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
  };

  // Handle logo file upload from input
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    processLogoFile(file);
  };

  // Drag and drop handlers
  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const files = e.dataTransfer.files;
    if (files.length === 0) return;

    const file = files[0];
    processLogoFile(file);
  };

  // Mutation to save company changes
  const saveCompanyMutation = useMutation({
    mutationFn: async (data: { name?: string; logo?: string | null; primaryColor?: string; accentColor?: string }) => {
      const response = await apiRequest("PATCH", "/api/company", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/company"] });
    },
  });

  const updateSetting = <K extends keyof BrandSettings>(key: K, value: BrandSettings[K]) => {
    setSettings({ ...settings, [key]: value });
    setHasChanges(true);
  };

  const handleSave = async () => {
    try {
      const updates: { name?: string; logo?: string | null; primaryColor?: string; accentColor?: string } = {};
      
      // Check if company name changed
      if (settings.companyName !== initialCompanyName) {
        updates.name = settings.companyName;
      }
      
      // Check if logo changed
      if (settings.logo !== initialLogo) {
        updates.logo = settings.logo;
      }
      
      // Check if colors changed
      if (settings.primaryColor !== initialPrimaryColor) {
        updates.primaryColor = settings.primaryColor;
      }
      if (settings.accentColor !== initialAccentColor) {
        updates.accentColor = settings.accentColor;
      }
      
      // Only call API if there are changes
      if (Object.keys(updates).length > 0) {
        await saveCompanyMutation.mutateAsync(updates);
      }
      
      toast({
        title: "Branding Updated",
        description: "Your branding settings have been saved.",
      });
      setHasChanges(false);
      setInitialCompanyName(settings.companyName);
      setInitialLogo(settings.logo);
      setInitialPrimaryColor(settings.primaryColor);
      setInitialAccentColor(settings.accentColor);
    } catch {
      toast({
        title: "Error",
        description: "Failed to save branding settings.",
        variant: "destructive",
      });
    }
  };

  const handleReset = () => {
    setSettings({ 
      ...defaultSettings, 
      companyName: initialCompanyName || defaultSettings.companyName,
      logo: initialLogo,
      primaryColor: initialPrimaryColor,
      accentColor: initialAccentColor,
    });
    setHasChanges(false);
    toast({
      title: "Settings Reset",
      description: "Branding settings have been reset to defaults.",
    });
  };

  const applyPreset = (preset: typeof colorPresets[0]) => {
    setSettings({
      ...settings,
      primaryColor: preset.primary,
      accentColor: preset.accent,
    });
    setHasChanges(true);
  };

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Palette className="h-6 w-6 text-primary" />
            Branding
          </h1>
          <p className="text-muted-foreground">Customize your organization's look and feel</p>
        </div>
        <div className="flex items-center gap-3">
          <Button 
            variant="outline" 
            onClick={handleReset}
            disabled={!hasChanges}
            data-testid="button-reset-branding"
          >
            <RotateCcw className="h-4 w-4 mr-2" />
            Reset
          </Button>
          <Button 
            onClick={handleSave}
            disabled={!hasChanges}
            data-testid="button-save-branding"
          >
            <Check className="h-4 w-4 mr-2" />
            Save Changes
          </Button>
        </div>
      </motion.div>

      <Tabs defaultValue="general" className="space-y-6">
        <TabsList>
          <TabsTrigger value="general" data-testid="tab-general">General</TabsTrigger>
          <TabsTrigger value="colors" data-testid="tab-colors">Colors</TabsTrigger>
        </TabsList>

        <TabsContent value="general" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Company Identity</CardTitle>
              <CardDescription>Basic branding information for your organization</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="company-name">Company Name</Label>
                <Input
                  id="company-name"
                  value={settings.companyName}
                  onChange={(e) => updateSetting("companyName", e.target.value)}
                  placeholder="Your Company Name"
                  data-testid="input-company-name"
                />
                <p className="text-sm text-muted-foreground">
                  This appears in the sidebar and emails
                </p>
              </div>

              <div className="space-y-4">
                <Label>Company Logo</Label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/svg+xml"
                  className="hidden"
                  onChange={handleLogoUpload}
                  data-testid="input-logo-upload"
                />
                <div 
                  className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
                    isDragging ? "border-primary bg-primary/5" : "border-muted-foreground/25"
                  }`}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                >
                  {settings.logo ? (
                    <div className="space-y-3">
                      <img src={settings.logo} alt="Logo" className="h-16 mx-auto object-contain" />
                      <div className="flex items-center justify-center gap-2">
                        <Button 
                          variant="outline" 
                          size="sm" 
                          onClick={() => fileInputRef.current?.click()}
                          data-testid="button-change-logo"
                        >
                          <RefreshCw className="h-4 w-4 mr-2" />
                          Change
                        </Button>
                        <Button 
                          variant="outline" 
                          size="sm" 
                          onClick={() => updateSetting("logo", null)}
                          data-testid="button-remove-logo"
                        >
                          Remove
                        </Button>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Recommended: {LOGO_SIZE}x{LOGO_SIZE} pixels
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <Image className="h-10 w-10 mx-auto text-muted-foreground" />
                      <p className="text-sm text-muted-foreground">
                        Drag & drop or click to upload
                      </p>
                      <Button 
                        variant="outline" 
                        size="sm" 
                        onClick={() => fileInputRef.current?.click()}
                        data-testid="button-upload-logo"
                      >
                        <Upload className="h-4 w-4 mr-2" />
                        Upload Logo
                      </Button>
                      <p className="text-xs text-muted-foreground">
                        PNG, JPG, or SVG (max 2MB). Recommended: {LOGO_SIZE}x{LOGO_SIZE}px
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="colors" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Color Scheme</CardTitle>
              <CardDescription>Choose your brand colors</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <Label className="mb-3 block">Color Presets</Label>
                <div className="flex flex-wrap gap-3">
                  {colorPresets.map((preset) => (
                    <button
                      key={preset.name}
                      onClick={() => applyPreset(preset)}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg border hover:border-primary transition-colors"
                      data-testid={`preset-${preset.name.toLowerCase()}`}
                    >
                      <div className="flex gap-1">
                        <div 
                          className="h-4 w-4 rounded-full" 
                          style={{ backgroundColor: preset.primary }}
                        />
                        <div 
                          className="h-4 w-4 rounded-full" 
                          style={{ backgroundColor: preset.accent }}
                        />
                      </div>
                      <span className="text-sm">{preset.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="primary-color">Primary Color</Label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      id="primary-color"
                      value={settings.primaryColor}
                      onChange={(e) => updateSetting("primaryColor", e.target.value)}
                      className="h-10 w-20 rounded cursor-pointer"
                    />
                    <Input
                      value={settings.primaryColor}
                      onChange={(e) => updateSetting("primaryColor", e.target.value)}
                      placeholder="#7c3aed"
                      className="flex-1"
                      data-testid="input-primary-color"
                    />
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Used for buttons, links, and highlights
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="accent-color">Accent Color</Label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      id="accent-color"
                      value={settings.accentColor}
                      onChange={(e) => updateSetting("accentColor", e.target.value)}
                      className="h-10 w-20 rounded cursor-pointer"
                    />
                    <Input
                      value={settings.accentColor}
                      onChange={(e) => updateSetting("accentColor", e.target.value)}
                      placeholder="#22c55e"
                      className="flex-1"
                      data-testid="input-accent-color"
                    />
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Used for success states and progress
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <Label>Preview</Label>
                <div className="border rounded-lg p-6 space-y-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <Button style={{ backgroundColor: settings.primaryColor }}>
                      Primary Button
                    </Button>
                    <Button variant="outline" style={{ borderColor: settings.primaryColor, color: settings.primaryColor }}>
                      Outline Button
                    </Button>
                    <div 
                      className="px-3 py-1 rounded-full text-white text-sm"
                      style={{ backgroundColor: settings.accentColor }}
                    >
                      Success Badge
                    </div>
                  </div>
                  <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                    <div 
                      className="h-full w-2/3 rounded-full"
                      style={{ backgroundColor: settings.primaryColor }}
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      
      <Dialog open={cropModalOpen} onOpenChange={(open) => !open && handleCropCancel()}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Crop className="h-5 w-5" />
              Crop Your Logo
            </DialogTitle>
            <DialogDescription>
              Position and resize your image to fit the recommended size of {LOGO_SIZE}x{LOGO_SIZE} pixels for best results.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="relative h-64 w-full bg-muted rounded-lg overflow-hidden">
              {imageToCrop && (
                <Cropper
                  image={imageToCrop}
                  crop={crop}
                  zoom={zoom}
                  aspect={1}
                  onCropChange={setCrop}
                  onCropComplete={onCropComplete}
                  onZoomChange={setZoom}
                  cropShape="rect"
                  showGrid
                />
              )}
            </div>
            
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <ZoomOut className="h-4 w-4" />
                <Slider
                  value={[zoom]}
                  onValueChange={(value) => setZoom(value[0])}
                  min={1}
                  max={3}
                  step={0.1}
                  className="flex-1"
                  data-testid="slider-zoom"
                />
                <ZoomIn className="h-4 w-4" />
              </div>
              <p className="text-xs text-muted-foreground text-center">
                Drag to position, use slider to zoom
              </p>
            </div>
          </div>
          
          <DialogFooter className="flex gap-2">
            <Button variant="outline" onClick={handleCropCancel} data-testid="button-cancel-crop">
              Cancel
            </Button>
            <Button onClick={handleCropConfirm} data-testid="button-confirm-crop">
              <Check className="h-4 w-4 mr-2" />
              Apply Crop
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
