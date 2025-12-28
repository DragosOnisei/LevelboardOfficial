import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { 
  Palette, Upload, Eye, Check, RotateCcw, Image, Type,
  Moon, Sun
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useTheme } from "@/lib/theme-provider";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";

interface BrandSettings {
  companyName: string;
  primaryColor: string;
  accentColor: string;
  logo: string | null;
  favicon: string | null;
  fontFamily: string;
  darkModeEnabled: boolean;
  customDomain: string;
}

const defaultSettings: BrandSettings = {
  companyName: "Levelboard",
  primaryColor: "#7c3aed",
  accentColor: "#22c55e",
  logo: null,
  favicon: null,
  fontFamily: "Inter",
  darkModeEnabled: true,
  customDomain: "",
};

const colorPresets = [
  { name: "Purple", primary: "#7c3aed", accent: "#22c55e" },
  { name: "Blue", primary: "#3b82f6", accent: "#f59e0b" },
  { name: "Green", primary: "#10b981", accent: "#6366f1" },
  { name: "Red", primary: "#ef4444", accent: "#14b8a6" },
  { name: "Orange", primary: "#f97316", accent: "#8b5cf6" },
];

const fontOptions = [
  "Inter",
  "Roboto",
  "Open Sans",
  "Poppins",
  "Montserrat",
  "Lato",
];

export default function BrandingPage() {
  const { toast } = useToast();
  const { theme, setTheme } = useTheme();
  const [settings, setSettings] = useState<BrandSettings>(defaultSettings);
  const [hasChanges, setHasChanges] = useState(false);
  const [initialCompanyName, setInitialCompanyName] = useState<string>("");
  const [initialLogo, setInitialLogo] = useState<string | null>(null);

  // Fetch company data
  const { data: company } = useQuery<{ id: string; name: string; logo?: string | null }>({
    queryKey: ["/api/company"],
  });

  // Update settings when company data loads
  useEffect(() => {
    if (company) {
      setSettings(prev => ({ 
        ...prev, 
        companyName: company.name || prev.companyName,
        logo: company.logo || null
      }));
      setInitialCompanyName(company.name || "");
      setInitialLogo(company.logo || null);
    }
  }, [company]);

  // Handle logo file upload
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    // Validate file size (2MB max)
    if (file.size > 2 * 1024 * 1024) {
      toast({
        title: "File too large",
        description: "Logo must be smaller than 2MB",
        variant: "destructive",
      });
      return;
    }

    // Validate file type
    if (!["image/png", "image/jpeg", "image/svg+xml"].includes(file.type)) {
      toast({
        title: "Invalid file type",
        description: "Logo must be PNG, JPG, or SVG",
        variant: "destructive",
      });
      return;
    }

    // Convert to base64
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result as string;
      updateSetting("logo", base64);
    };
    reader.readAsDataURL(file);
  };

  // Mutation to save company changes
  const saveCompanyMutation = useMutation({
    mutationFn: async (data: { name?: string; logo?: string | null }) => {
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
      const updates: { name?: string; logo?: string | null } = {};
      
      // Check if company name changed
      if (settings.companyName !== initialCompanyName) {
        updates.name = settings.companyName;
      }
      
      // Check if logo changed
      if (settings.logo !== initialLogo) {
        updates.logo = settings.logo;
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
    } catch {
      toast({
        title: "Error",
        description: "Failed to save branding settings.",
        variant: "destructive",
      });
    }
  };

  const handleReset = () => {
    setSettings({ ...defaultSettings, companyName: initialCompanyName || defaultSettings.companyName });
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
          <TabsTrigger value="typography" data-testid="tab-typography">Typography</TabsTrigger>
          <TabsTrigger value="advanced" data-testid="tab-advanced">Advanced</TabsTrigger>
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

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <Label>Company Logo</Label>
                  <div className="border-2 border-dashed rounded-lg p-8 text-center">
                    {settings.logo ? (
                      <div className="space-y-2">
                        <img src={settings.logo} alt="Logo" className="h-16 mx-auto object-contain" />
                        <Button 
                          variant="outline" 
                          size="sm" 
                          onClick={() => updateSetting("logo", null)}
                          data-testid="button-remove-logo"
                        >
                          Remove
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <Image className="h-10 w-10 mx-auto text-muted-foreground" />
                        <p className="text-sm text-muted-foreground">
                          Drag & drop or click to upload
                        </p>
                        <label htmlFor="logo-upload">
                          <input
                            id="logo-upload"
                            type="file"
                            accept="image/png,image/jpeg,image/svg+xml"
                            className="hidden"
                            onChange={handleLogoUpload}
                            data-testid="input-logo-upload"
                          />
                          <Button variant="outline" size="sm" asChild>
                            <span>
                              <Upload className="h-4 w-4 mr-2" />
                              Upload Logo
                            </span>
                          </Button>
                        </label>
                        <p className="text-xs text-muted-foreground">
                          PNG, SVG or JPG (max 2MB)
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-4">
                  <Label>Favicon</Label>
                  <div className="border-2 border-dashed rounded-lg p-8 text-center">
                    {settings.favicon ? (
                      <div className="space-y-2">
                        <img src={settings.favicon} alt="Favicon" className="h-10 mx-auto" />
                        <Button variant="outline" size="sm" onClick={() => updateSetting("favicon", null)}>
                          Remove
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <Image className="h-10 w-10 mx-auto text-muted-foreground" />
                        <p className="text-sm text-muted-foreground">
                          Square image for browser tabs
                        </p>
                        <Button variant="outline" size="sm">
                          <Upload className="h-4 w-4 mr-2" />
                          Upload Favicon
                        </Button>
                        <p className="text-xs text-muted-foreground">
                          PNG or ICO (32x32px recommended)
                        </p>
                      </div>
                    )}
                  </div>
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
                  <div className="flex items-center gap-4">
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

        <TabsContent value="typography" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Typography</CardTitle>
              <CardDescription>Configure fonts for your application</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label>Font Family</Label>
                <Select 
                  value={settings.fontFamily} 
                  onValueChange={(value) => updateSetting("fontFamily", value)}
                >
                  <SelectTrigger data-testid="select-font-family">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {fontOptions.map((font) => (
                      <SelectItem key={font} value={font}>
                        <span style={{ fontFamily: font }}>{font}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-4">
                <Label>Preview</Label>
                <div 
                  className="border rounded-lg p-6 space-y-4"
                  style={{ fontFamily: settings.fontFamily }}
                >
                  <h1 className="text-2xl font-bold">Heading Example</h1>
                  <p className="text-base">
                    This is a paragraph of body text to show how your chosen font looks in practice.
                    It includes both regular and <strong>bold text</strong> to demonstrate weight variations.
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Small text and captions will appear like this.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="advanced" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Advanced Settings</CardTitle>
              <CardDescription>Additional customization options</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <Label>Dark Mode</Label>
                  <p className="text-sm text-muted-foreground">
                    Allow users to switch between light and dark themes
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Sun className="h-4 w-4 text-muted-foreground" />
                  <Switch
                    checked={theme === "dark"}
                    onCheckedChange={(checked) => setTheme(checked ? "dark" : "light")}
                  />
                  <Moon className="h-4 w-4 text-muted-foreground" />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="custom-domain">Custom Domain</Label>
                <Input
                  id="custom-domain"
                  value={settings.customDomain}
                  onChange={(e) => updateSetting("customDomain", e.target.value)}
                  placeholder="levelboard.yourcompany.com"
                  data-testid="input-custom-domain"
                />
                <p className="text-sm text-muted-foreground">
                  Point your domain's CNAME to our servers for white-label access
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
