"use client";

import React, { useState, useRef, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useDropzone } from "react-dropzone";
import {
  UploadCloud,
  ArrowLeftRight,
  Download,
  Trash2,
  Lock,
  Unlock,
  RefreshCw,
  Sparkles,
  FileImage,
  Loader,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import useLocalStorage from "@/hooks/use-local-storage";
import { enhanceImage } from "@/ai/flows/enhance-image-flow";
import type { EnhanceImageInput } from "@/ai/flows/enhance-image.schema";

type AspectRatio = "free" | "original" | "1:1" | "4:3" | "16:9";
type OutputFormat = "image/jpeg" | "image/png" | "image/webp";

const aspectRatios: { value: AspectRatio; label: string; ratio: number | null }[] = [
  { value: "free", label: "Freeform", ratio: null },
  { value: "original", label: "Original", ratio: null },
  { value: "1:1", label: "Square (1:1)", ratio: 1 },
  { value: "4:3", label: "Standard (4:3)", ratio: 4 / 3 },
  { value: "16:9", label: "Widescreen (16:9)", ratio: 16 / 9 },
];

const formatInfo = {
  "image/jpeg": { label: "JPEG", extension: "jpg" },
  "image/png": { label: "PNG", extension: "png" },
  "image/webp": { label: "WebP", extension: "webp" },
};

function formatBytes(bytes: number, decimals = 2) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

function UploadView({ onDrop }: { onDrop: (files: File[]) => void }) {
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    multiple: false,
    accept: { 'image/*': ['.jpeg', '.jpg', '.png', '.gif', '.webp'] }
  });

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="w-full max-w-3xl mx-auto">
      <Card {...getRootProps()} className={`border-2 border-dashed transition-colors duration-300 ${isDragActive ? "border-primary bg-primary/10" : "hover:border-primary/50"}`}>
        <input {...getInputProps()} />
        <CardContent className="flex flex-col items-center justify-center p-16 text-center cursor-pointer space-y-4">
          <motion.div
            animate={{ y: [0, -5, 0] }}
            transition={{ repeat: Infinity, duration: 1.5 }}
          >
            <UploadCloud className="h-16 w-16 text-muted-foreground" />
          </motion.div>
          <h3 className="text-2xl font-semibold">
            {isDragActive ? "Drop your image here" : "Drag & drop an image"}
          </h3>
          <p className="text-muted-foreground">or</p>
          <Button variant="default" size="lg" className="pointer-events-none">Click to select a file</Button>
          <p className="text-xs text-muted-foreground pt-4">Supports: JPG, PNG, GIF, WebP</p>
        </CardContent>
      </Card>
    </motion.div>
  );
}

export default function ImageResizer() {
  const [image, setImage] = useState<File | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [originalDimensions, setOriginalDimensions] = useState<{ width: number; height: number } | null>(null);
  const [originalSize, setOriginalSize] = useState<number | null>(null);

  const [width, setWidth] = useLocalStorage("qir-width", 1920);
  const [height, setHeight] = useLocalStorage("qir-height", 1080);
  const [quality, setQuality] = useLocalStorage("qir-quality", 80);
  const [keepAspectRatio, setKeepAspectRatio] = useLocalStorage("qir-aspect-lock", true);
  const [selectedAspectRatio, setSelectedAspectRatio] = useLocalStorage<AspectRatio>("qir-aspect-ratio", "original");
  const [outputFormat, setOutputFormat] = useLocalStorage<OutputFormat>("qir-output-format", "image/jpeg");

  const [processedImageUrl, setProcessedImageUrl] = useState<string | null>(null);
  const [processedSize, setProcessedSize] = useState<number | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const { toast } = useToast();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      const file = acceptedFiles[0];
      if (!file.type.startsWith("image/")) {
        toast({ title: "Invalid file type", description: "Please upload an image file.", variant: "destructive" });
        return;
      }
      
      // Revoke previous URL if it exists
      if (imageUrl) {
        URL.revokeObjectURL(imageUrl);
      }

      setImage(file);
      setOriginalSize(file.size);
      const url = URL.createObjectURL(file);
      setImageUrl(url);

      const img = new Image();
      img.onload = () => {
        setOriginalDimensions({ width: img.width, height: img.height });
        setWidth(img.width);
        setHeight(img.height);
        
        let initialFormat: OutputFormat = "image/jpeg";
        if (file.type === "image/png") initialFormat = "image/png";
        else if (file.type === "image/webp") initialFormat = "image/webp";
        setOutputFormat(initialFormat);

        // Do not revoke here, it's needed for processing
      };
      img.src = url;
    }
  }, [toast, setWidth, setHeight, setOutputFormat, imageUrl]);

  // Cleanup effect to revoke URL on unmount or when image changes
  useEffect(() => {
    return () => {
      if (imageUrl) {
        URL.revokeObjectURL(imageUrl);
      }
    };
  }, [imageUrl]);
  
  const getProcessedBlob = (dataUrl: string): Promise<Blob | null> => {
    return fetch(dataUrl).then(res => res.blob());
  };

  const processImage = useCallback(async (customImageSrc?: string) => {
    const sourceImage = customImageSrc ? customImageSrc : (imageUrl || '');
    if (!sourceImage || !originalDimensions || width <= 0 || height <= 0) return;
    
    setIsProcessing(true);

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) {
      toast({ title: "Error", description: "Could not process image.", variant: "destructive" });
      setIsProcessing(false);
      return;
    }

    const img = new Image();
    img.crossOrigin = "anonymous"; // Allow loading cross-origin images for canvas
    img.onload = async () => {
      canvas.width = width;
      canvas.height = height;
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      
      const dataUrl = canvas.toDataURL(outputFormat, quality / 100);
      setProcessedImageUrl(dataUrl);

      const blob = await getProcessedBlob(dataUrl);
      if (blob) {
        setProcessedSize(blob.size);
      }

      setIsProcessing(false);
      // No revoke needed here for Object URLs as it's handled on change/unmount
    };
    img.onerror = () => {
      toast({ title: "Error", description: "Could not load image for processing.", variant: "destructive" });
      setIsProcessing(false);
    }
    img.src = sourceImage;
  }, [imageUrl, width, height, quality, originalDimensions, toast, outputFormat]);
  
  useEffect(() => {
    if (image && !isEnhancing) {
        const handler = setTimeout(() => processImage(), 300);
        return () => clearTimeout(handler);
    }
  }, [width, height, quality, image, outputFormat, processImage, isEnhancing]);

  const handleDimensionChange = (dimension: "width" | "height", valueStr: string) => {
    let value = parseInt(valueStr, 10);
    if (isNaN(value)) value = 0;
    if (value < 0) value = 0;


    if (keepAspectRatio && originalDimensions) {
      const aspectRatioData = aspectRatios.find(ar => ar.value === selectedAspectRatio);
      let ratio: number | null = aspectRatioData?.ratio ?? null;
      if (selectedAspectRatio === 'original') ratio = originalDimensions.width / originalDimensions.height;
      
      if (ratio) {
        if (dimension === 'width') { setWidth(value); setHeight(Math.round(value / ratio)); } 
        else { setHeight(value); setWidth(Math.round(value * ratio)); }
      } else {
        if (dimension === 'width') setWidth(value); else setHeight(value);
      }
    } else {
      if (dimension === 'width') setWidth(value); else setHeight(value);
    }
  };

  const handleAspectRatioChange = (value: AspectRatio) => {
    setSelectedAspectRatio(value);
    if (!originalDimensions) return;

    let newWidth = width;
    let newHeight = height;

    const aspectRatioData = aspectRatios.find(ar => ar.value === value);
    if (value === 'original') {
      newHeight = Math.round(newWidth / (originalDimensions.width / originalDimensions.height));
    } else if (aspectRatioData?.ratio) {
      newHeight = Math.round(newWidth / aspectRatioData.ratio);
    }
    
    setWidth(newWidth);
    setHeight(newHeight);
  };
  
  const handleNewImage = () => {
    setImage(null);
    setImageUrl(null); // This will trigger the cleanup effect
    setProcessedImageUrl(null);
    setOriginalDimensions(null);
    setOriginalSize(null);
    setProcessedSize(null);
  };

  const handleDownload = () => {
    if (!processedImageUrl || !image) return;
    const link = document.createElement("a");
    link.href = processedImageUrl;
    const name = image.name.substring(0, image.name.lastIndexOf('.'));
    const ext = formatInfo[outputFormat].extension;
    link.download = `${name}-resized.${ext}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast({ title: "Download Started", description: "Your optimized image is downloading." });
  };

  const handleReset = () => {
    if (!originalDimensions) return;
    setWidth(originalDimensions.width);
    setHeight(originalDimensions.height);
    setQuality(80);
    setSelectedAspectRatio('original');
    setKeepAspectRatio(true);
    if (image) {
      let initialFormat: OutputFormat = "image/jpeg";
      if (image.type === "image/png") initialFormat = "image/png";
      else if (image.type === "image/webp") initialFormat = "image/webp";
      setOutputFormat(initialFormat);
    }
    setProcessedImageUrl(null);
    setProcessedSize(null);
    toast({ title: "Settings Reset", description: "Image settings have been reset to default." });
  };
  
  const handleEnhance = async () => {
    if (!imageUrl) return;
    setIsEnhancing(true);
    toast({ title: "AI Enhancement Started", description: "The AI is working its magic... This might take a moment." });
    try {
        const response = await fetch(imageUrl);
        const blob = await response.blob();
        const reader = new FileReader();
        reader.readAsDataURL(blob);
        reader.onloadend = async () => {
            const base64data = reader.result as string;
            try {
                const result = await enhanceImage({ photoDataUri: base64data });
                if (result.enhancedImageUri) {
                    setProcessedImageUrl(result.enhancedImageUri);
                    const blob = await getProcessedBlob(result.enhancedImageUri);
                    if (blob) {
                        setProcessedSize(blob.size);
                    }
                    setWidth(result.newWidth);
                    setHeight(result.newHeight);

                    toast({ title: "Enhancement Complete!", description: "The image has been successfully enhanced and upscaled." });
                } else {
                    throw new Error("AI did not return an image.");
                }
            } catch (e: any) {
                console.error(e);
                toast({ title: "Enhancement Failed", description: e.message || "The AI enhancement failed. Please try again.", variant: "destructive" });
            } finally {
                setIsEnhancing(false);
            }
        };
    } catch(e: any) {
        console.error(e);
        toast({ title: "Enhancement Failed", description: "Could not load image for enhancement.", variant: "destructive" });
        setIsEnhancing(false);
    }
  };


  const originalFileCard = (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-lg flex items-center gap-2">
          <FileImage className="h-5 w-5" /> Original Image
        </CardTitle>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground space-y-1 pt-0 px-6 pb-4">
        {image && <p className="font-medium text-foreground truncate">{image.name}</p>}
        {originalDimensions && <p>{originalDimensions.width} x {originalDimensions.height} px</p>}
        {originalSize && <p>{formatBytes(originalSize)}</p>}
      </CardContent>
    </Card>
  );

  return (
    <div className="w-full max-w-7xl">
      <AnimatePresence mode="wait">
        {!image ? (
          <UploadView key="uploader" onDrop={onDrop} />
        ) : (
          <motion.div key="editor" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="grid grid-cols-1 lg:grid-cols-[1fr,400px] gap-8">
            <div className="space-y-6">
              <Card className="overflow-hidden shadow-lg">
                <CardContent className="p-4 relative bg-muted/20 aspect-video flex items-center justify-center">
                    {(isProcessing || isEnhancing) && (
                        <div className="absolute inset-0 bg-black/30 z-10 flex flex-col items-center justify-center text-white space-y-2">
                            {isEnhancing ? <Sparkles className="h-8 w-8 animate-pulse" /> : <Loader className="h-8 w-8 animate-spin" />}
                            <span className="font-medium">{isEnhancing ? "Enhancing..." : "Processing..."}</span>
                        </div>
                    )}
                    <AnimatePresence mode="wait">
                    <motion.img
                        key={processedImageUrl || imageUrl}
                        src={processedImageUrl || imageUrl || ''}
                        alt="Preview"
                        className="max-w-full max-h-[60vh] object-contain shadow-md rounded-md"
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        transition={{ duration: 0.2 }}
                    />
                    </AnimatePresence>
                </CardContent>
              </Card>
              {originalFileCard}
            </div>

            <div className="lg:col-start-2 row-start-1 lg:row-start-auto space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Options</CardTitle>
                  <CardDescription>Adjust the settings to resize your image.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="space-y-2">
                    <Label>Dimensions (px)</Label>
                    <div className="flex items-center space-x-2">
                      <Input type="number" min="1" value={width} onChange={e => handleDimensionChange('width', e.target.value)} aria-label="Width" />
                      <button onClick={() => setKeepAspectRatio(k => !k)} className="p-2 rounded-md hover:bg-muted" title="Lock/Unlock Aspect Ratio">
                        {keepAspectRatio ? <Lock className="h-4 w-4"/> : <Unlock className="h-4 w-4"/>}
                      </button>
                      <Input type="number" min="1" value={height} onChange={e => handleDimensionChange('height', e.target.value)} aria-label="Height" />
                    </div>
                  </div>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="aspect-ratio-select">Aspect Ratio</Label>
                    </div>
                    <Select value={selectedAspectRatio} onValueChange={handleAspectRatioChange} disabled={keepAspectRatio === false}>
                      <SelectTrigger id="aspect-ratio-select" disabled={keepAspectRatio === false}><SelectValue placeholder="Select ratio" /></SelectTrigger>
                      <SelectContent>
                        {aspectRatios.map(ar => <SelectItem key={ar.value} value={ar.value}>{ar.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="output-format-select">Format</Label>
                    <Select value={outputFormat} onValueChange={(v: OutputFormat) => setOutputFormat(v)}>
                      <SelectTrigger id="output-format-select"><SelectValue placeholder="Select format" /></SelectTrigger>
                      <SelectContent>
                        {Object.entries(formatInfo).map(([value, { label }]) => (
                            <SelectItem key={value} value={value}>{label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  
                  {outputFormat !== 'image/png' && (
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                        <Label htmlFor="quality-slider">Quality</Label>
                        <span className="text-sm font-medium text-muted-foreground">{quality}%</span>
                    </div>
                    <Slider id="quality-slider" value={[quality]} onValueChange={([val]) => setQuality(val)} max={100} step={1} />
                  </div>
                  )}

                  <Button size="lg" className="w-full bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700 text-white" onClick={handleEnhance} disabled={isEnhancing || isProcessing}>
                    {isEnhancing ? <Loader className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
                    Smart Enhance (AI)
                  </Button>
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader>
                    <CardTitle className="text-lg">Output</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="text-sm space-y-1">
                        <p className="font-medium text-foreground">New Dimensions: <span className="font-normal text-muted-foreground">{width} x {height} px</span></p>
                        <p className="font-medium text-foreground">Estimated Size: <span className="font-normal text-muted-foreground">{processedSize ? formatBytes(processedSize) : '...'}</span></p>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                        <Button variant="outline" onClick={handleNewImage}><Trash2 className="mr-2 h-4 w-4" />New</Button>
                        <Button variant="outline" onClick={handleReset}><RefreshCw className="mr-2 h-4 w-4" />Reset</Button>
                    </div>
                    <Button size="lg" className="w-full" onClick={handleDownload} disabled={isProcessing || isEnhancing || !processedImageUrl}>
                        {(isProcessing || isEnhancing) ? <Loader className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
                        Download Image
                    </Button>
                </CardContent>
              </Card>

            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
}
