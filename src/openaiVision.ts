import { writeFile } from 'fs/promises';

import { OpenAIClientBase, OpenAIClientOptions } from './openaiBase';

type ImageRecord = {
  b64_json?: string;
  url?: string;
};

type ImageResponse = {
  data?: ImageRecord[];
  [key: string]: unknown;
};

export class OpenAIVisionClient extends OpenAIClientBase {
  constructor(options: OpenAIClientOptions = {}) {
    super(options);
  }

  async generateImage(
    prompt: string,
    model = 'gpt-image-1',
    size = '1024x1024',
    responseFormat = 'b64_json',
    outputPath?: string,
    timeout?: number,
    extraParams: Record<string, unknown> = {},
  ): Promise<Buffer[] | ImageResponse> {
    const payload: Record<string, unknown> = {
      model,
      prompt,
      size,
      ...extraParams,
    };

    let expectsJson = true;

    if (responseFormat === 'b64_json' || responseFormat === 'url') {
      payload.response_format = responseFormat;
    } else if (responseFormat === 'png' || responseFormat === 'jpeg' || responseFormat === 'webp') {
      payload.output_format = responseFormat;
      expectsJson = false;
    } else {
      throw new Error(`Unsupported response_format: ${responseFormat}`);
    }

    if (expectsJson) {
      const response = await this.postJson<ImageResponse>('/v1/images/generations', payload, timeout);
      const filename = `response_${this.timestamp()}.json`;
      await writeFile(filename, JSON.stringify(response, null, 2), 'utf8');
      console.log(`Response saved to file ${filename}`);

      const images = this.decodeImages(response, responseFormat);
      if (outputPath && images.length > 0) {
        await writeFile(outputPath, images[0]);
      }

      return images.length > 0 ? images : response;
    }

    const binary = await this.postBinary('/v1/images/generations', payload, timeout);
    const buffer = Buffer.from(binary);

    if (outputPath) {
      await writeFile(outputPath, buffer);
    }

    return [buffer];
  }

  private decodeImages(response: ImageResponse, responseFormat: string): Buffer[] {
    const records = response.data ?? [];
    const images: Buffer[] = [];

    for (const record of records) {
      if (!record) {
        continue;
      }
      if (responseFormat === 'b64_json' && record.b64_json) {
        images.push(Buffer.from(record.b64_json, 'base64'));
      } else if (responseFormat === 'url' && record.url) {
        images.push(Buffer.from(record.url, 'utf8'));
      }
    }

    return images;
  }

  private timestamp(): string {
    const date = new Date();
    const pad = (value: number) => value.toString().padStart(2, '0');
    return [
      date.getFullYear().toString(),
      pad(date.getMonth() + 1),
      pad(date.getDate()),
    ].join('') + '_' + [pad(date.getHours()), pad(date.getMinutes()), pad(date.getSeconds())].join('');
  }
}
