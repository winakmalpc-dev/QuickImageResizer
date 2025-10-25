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
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import useLocalStorage from "@/hooks/use-local-storage";

type AspectRatio = "free" | "original" | "1:1" | "4:3" | "16:9";

const aspectRatios: { value: AspectRatio; label: string; ratio: number | null }[] = [
  { value: "free", label: "Freeform", ratio: null },
  { value: "original", label: "Original", ratio: null },
  { value: "1:1", label: "Square (1:1)", ratio: 1 },
  { value: "4:3", label: "Standard (4:3)", ratio: 4 / 3 },
  { value: "16:9", label: "Widescreen (16:9)", ratio: 16 / 9 },
];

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

  const [width, setWidth] = useLocalStorage("qir-width", 1920);
  const [height, setHeight] = useLocalStorage("qir-height", 1080);
  const [quality, setQuality] = useLocalStorage("qir-quality", 80);
  const [keepAspectRatio, setKeepAspectRatio] = useLocalStorage("qir-aspect-lock", true);
  const [selectedAspectRatio, setSelectedAspectRatio] = useLocalStorage<AspectRatio>("qir-aspect-ratio", "original");

  const [processedImageUrl, setProcessedImageUrl] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const { toast } = useToast();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      const file = acceptedFiles[0];
      if (!file.type.startsWith("image/")) {
        toast({ title: "Invalid file type", description: "Please upload an image file.", variant: "destructive" });
        return;
      }
      setImage(file);
      const url = URL.createObjectURL(file);
      setImageUrl(url);

      const img = new Image();
      img.onload = () => {
        setOriginalDimensions({ width: img.width, height: img.height });
        setWidth(img.width);
        setHeight(img.height);
        URL.revokeObjectURL(img.src);
      };
      img.src = url;
    }
  }, [toast, setWidth, setHeight]);

  const processImage = useCallback(async () => {
    if (!image || !originalDimensions || width <= 0 || height <= 0) return;
    setIsProcessing(true);

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) {
      toast({ title: "Error", description: "Could not process image.", variant: "destructive" });
      setIsProcessing(false);
      return;
    }

    const img = new Image();
    img.onload = () => {
      canvas.width = width;
      canvas.height = height;
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      let outputType = image.type;
      if (outputType === 'image/gif') outputType = 'image/png';
      const dataUrl = canvas.toDataURL(outputType, quality / 100);
      setProcessedImageUrl(dataUrl);
      setIsProcessing(false);
      URL.revokeObjectURL(img.src);
    };
    img.onerror = () => {
      toast({ title: "Error", description: "Could not load image for processing.", variant: "destructive" });
      setIsProcessing(false);
    }
    img.src = URL.createObjectURL(image);
  }, [image, width, height, quality, originalDimensions, toast]);
  
  useEffect(() => {
    if (image) {
        const handler = setTimeout(() => processImage(), 300);
        return () => clearTimeout(handler);
    }
  }, [width, height, quality, image, processImage]);

  const handleDimensionChange = (dimension: "width" | "height", valueStr: string) => {
    const value = parseInt(valueStr, 10);
    if (isNaN(value) || value <= 0) {
      if (dimension === 'width') setWidth(0); else setHeight(0);
      return;
    }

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
    const aspectRatioData = aspectRatios.find(ar => ar.value === value);
    let ratio: number | null = aspectRatioData?.ratio ?? null;
    if (value === 'original') ratio = originalDimensions.width / originalDimensions.height;
    if (ratio) setHeight(Math.round(width / ratio));
  };
  
  const handleNewImage = () => {
    setImage(null);
    setImageUrl(null);
    setProcessedImageUrl(null);
    setOriginalDimensions(null);
    if (imageUrl) URL.revokeObjectURL(imageUrl);
  };

  const handleDownload = () => {
    if (!processedImageUrl || !image) return;
    const link = document.createElement("a");
    link.href = processedImageUrl;
    const name = image.name.substring(0, image.name.lastIndexOf('.'));
    const ext = processedImageUrl.startsWith('data:image/png') ? 'png' : 'jpg';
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
    toast({ title: "Settings Reset", description: "Image settings have been reset to original." });
  };

  return (
    <div className="w-full">
      <AnimatePresence mode="wait">
        {!image ? (
          <UploadView key="uploader" onDrop={onDrop} />
        ) : (
          <motion.div key="editor" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2">
              <Card className="overflow-hidden">
                <CardContent className="p-4 relative bg-muted/30 aspect-video flex items-center justify-center">
                    {isProcessing && <div className="absolute inset-0 bg-black/20 z-10 flex items-center justify-center"><RefreshCw className="h-8 w-8 text-white animate-spin" /></div>}
                    <AnimatePresence mode="wait">
                    <motion.img
                        key={processedImageUrl || imageUrl}
                        src={processedImageUrl || imageUrl || ''}
                        alt="Preview"
                        className="max-w-full max-h-full object-contain"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                    />
                    </AnimatePresence>
                </CardContent>
              </Card>
            </div>

            <div className="lg:col-span-1 space-y-6">
              <Card>
                <CardHeader><CardTitle>Options</CardTitle></CardHeader>
                <CardContent className="space-y-6">
                  <div className="space-y-2">
                    <Label>Dimensions</Label>
                    <div className="flex items-center space-x-2">
                      <Input type="number" value={width} onChange={e => handleDimensionChange('width', e.target.value)} aria-label="Width" />
                      <ArrowLeftRight className="h-4 w-4 text-muted-foreground" />
                      <Input type="number" value={height} onChange={e => handleDimensionChange('height', e.target.value)} aria-label="Height" />
                    </div>
                  </div>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="aspect-ratio-select">Aspect Ratio</Label>
                      <div className="flex items-center space-x-2">
                        <Switch id="aspect-ratio-lock" checked={keepAspectRatio} onCheckedChange={setKeepAspectRatio} />
                        <Label htmlFor="aspect-ratio-lock">{keepAspectRatio ? <Lock className="h-4 w-4"/> : <Unlock className="h-4 w-4"/>}</Label>
                      </div>
                    </div>
                    <Select value={selectedAspectRatio} onValueChange={handleAspectRatioChange}>
                      <SelectTrigger id="aspect-ratio-select"><SelectValue placeholder="Select ratio" /></SelectTrigger>
                      <SelectContent>
                        {aspectRatios.map(ar => <SelectItem key={ar.value} value={ar.value}>{ar.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                        <Label htmlFor="quality-slider">Quality</Label>
                        <span className="text-sm font-medium text-muted-foreground">{quality}%</span>
                    </div>
                    <Slider id="quality-slider" value={[quality]} onValueChange={([val]) => setQuality(val)} max={100} step={1} />
                  </div>
                </CardContent>
              </Card>

              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" onClick={handleNewImage}><Trash2 className="mr-2 h-4 w-4" />New Image</Button>
                <Button variant="outline" onClick={handleReset}><RefreshCw className="mr-2 h-4 w-4" />Reset</Button>
              </div>
              <Button size="lg" className="w-full" onClick={handleDownload} disabled={isProcessing}>
                {isProcessing ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
                Download Image
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
}
