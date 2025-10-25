import { readFile, stat, writeFile } from 'fs/promises';
import path from 'path';

import { MultipartFile, OpenAIClientBase, OpenAIClientOptions } from './openaiBase';

export class OpenAIAudioClient extends OpenAIClientBase {
  constructor(options: OpenAIClientOptions = {}) {
    super(options);
  }

  async transcribe(
    audioPath: string,
    model = 'gpt-4o-transcribe',
    timeout?: number,
    extraParams: Record<string, unknown> = {},
  ): Promise<Record<string, unknown>> {
    const resolvedPath = audioPath;
    await this.assertFileExists(resolvedPath);

    const payload: Record<string, string | number | boolean | undefined> = {
      model,
    };

    for (const [key, value] of Object.entries(extraParams)) {
      if (value !== undefined && value !== null) {
        if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
          payload[key] = value;
        } else {
          payload[key] = JSON.stringify(value);
        }
      }
    }

    const buffer = await readFile(resolvedPath);
    const file: MultipartFile = {
      content: buffer,
      filename: path.basename(resolvedPath),
      contentType: 'application/octet-stream',
    };

    return this.postMultipart('/v1/audio/transcriptions', payload, { file }, timeout);
  }

  async generateSpeech(
    text: string,
    model = 'gpt-4o-mini-tts',
    voice = 'alloy',
    format = 'mp3',
    outputPath?: string,
    timeout?: number,
    extraParams: Record<string, unknown> = {},
  ): Promise<Buffer> {
    const payload: Record<string, unknown> = {
      model,
      input: text,
      voice,
      format,
      ...extraParams,
    };

    const arrayBuffer = await this.postBinary('/v1/audio/speech', payload, timeout);
    const buffer = Buffer.from(arrayBuffer);

    if (outputPath) {
      await writeFile(outputPath, buffer);
    }

    return buffer;
  }

  private async assertFileExists(target: string): Promise<void> {
    try {
      const info = await stat(target);
      if (!info.isFile()) {
        throw new Error(`Audio file not found: ${target}`);
      }
    } catch {
      throw new Error(`Audio file not found: ${target}`);
    }
  }
}
