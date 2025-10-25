'use server';
/**
 * @fileOverview An AI flow for enhancing and upscaling images.
 *
 * - enhanceImage - A function that takes an image and enhances it.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import { EnhanceImageInputSchema, EnhanceImageOutputSchema, type EnhanceImageInput, type EnhanceImageOutput } from './enhance-image.schema';


const prompt = ai.definePrompt({
  name: 'enhanceImagePrompt',
  input: { schema: EnhanceImageInputSchema },
  output: { schema: z.object({ reasoning: z.string() }) }, // We don't need structured output for the reasoning, just text.
  prompt: `You are an expert photo editor. Your task is to upscale and enhance the provided image. 
  Your goal is to increase the resolution by 2x and improve the overall quality, making it sharper and more vibrant. 
  Do not crop the image or change its aspect ratio. Return only the enhanced image.
  
  Image: {{media url=photoDataUri}}`,
  config: {
    // We expect both text and an image back from the model
    responseModalities: ['TEXT', 'IMAGE'],
  },
  model: 'googleai/gemini-2.5-flash-image-preview',
});


const enhanceImageFlow = ai.defineFlow(
  {
    name: 'enhanceImageFlow',
    inputSchema: EnhanceImageInputSchema,
    outputSchema: EnhanceImageOutputSchema,
  },
  async (input) => {
    const { media, output } = await prompt(input);
    
    if (!media || !media.url) {
        throw new Error("The AI model did not return an enhanced image.");
    }
    
    // A simple way to get dimensions from a data URI without external libraries
    // This is a simplified and might not cover all edge cases, but works for base64 images.
    const getDimensions = (dataUri: string): Promise<{ width: number; height: number }> => {
        return new Promise((resolve, reject) => {
            const img = new (require('canvas').Image)();
            img.onload = () => resolve({ width: img.width, height: img.height });
            img.onerror = reject;
            img.src = dataUri;
        });
    };

    const dimensions = await getDimensions(media.url);

    return {
        enhancedImageUri: media.url,
        newWidth: dimensions.width,
        newHeight: dimensions.height
    };
  }
);

export async function enhanceImage(input: EnhanceImageInput): Promise<EnhanceImageOutput> {
  return enhanceImageFlow(input);
}
