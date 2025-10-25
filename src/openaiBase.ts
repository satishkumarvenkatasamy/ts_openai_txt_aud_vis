import { existsSync, readFileSync } from 'fs';

export interface OpenAIClientOptions {
  apiKey?: string;
  apiKeyPath?: string;
  baseUrl?: string;
  timeout?: number; // seconds
}

export interface MultipartFile {
  content: Blob | Buffer;
  filename?: string;
  contentType?: string;
}

export abstract class OpenAIClientBase {
  static defaultKeyPath = '/Users/satishkumar/openai.key';

  protected readonly apiKey: string;
  protected readonly baseUrl: string;
  protected readonly timeout: number;

  constructor(options: OpenAIClientOptions = {}) {
    this.timeout = options.timeout ?? 200;
    this.baseUrl = (options.baseUrl ?? 'https://api.openai.com').replace(/\/$/, '');
    this.apiKey = this.resolveApiKey(options.apiKey, options.apiKeyPath);
  }

  protected async postJson<TResponse>(
    endpoint: string,
    payload: Record<string, unknown>,
    timeout?: number,
  ): Promise<TResponse> {
    const controller = this.createAbortController(timeout);
    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!response.ok) {
      const message = await response.text();
      throw new Error(`OpenAI API request failed (${response.status}): ${message}`);
    }

    return (await response.json()) as TResponse;
  }

  protected async postMultipart<TResponse>(
    endpoint: string,
    fields: Record<string, string | number | boolean | undefined | null>,
    files: Record<string, MultipartFile>,
    timeout?: number,
  ): Promise<TResponse> {
    const form = new FormData();

    for (const [key, value] of Object.entries(fields)) {
      if (value !== undefined && value !== null) {
        form.append(key, String(value));
      }
    }

    for (const [fieldName, file] of Object.entries(files)) {
      if (!file) {
        continue;
      }

      let payload: Blob;
      if (file.content instanceof Blob) {
        payload = file.content;
      } else {
        const arrayBuffer = this.bufferToArrayBuffer(file.content);
        payload = new Blob([arrayBuffer], {
          type: file.contentType ?? 'application/octet-stream',
        });
      }

      form.append(fieldName, payload, file.filename);
    }

    const controller = this.createAbortController(timeout);
    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: form,
      signal: controller.signal,
    });

    if (!response.ok) {
      const message = await response.text();
      throw new Error(`OpenAI API request failed (${response.status}): ${message}`);
    }

    return (await response.json()) as TResponse;
  }

  protected async postBinary(
    endpoint: string,
    payload: Record<string, unknown>,
    timeout?: number,
  ): Promise<ArrayBuffer> {
    const controller = this.createAbortController(timeout);
    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!response.ok) {
      const message = await response.text();
      throw new Error(`OpenAI API request failed (${response.status}): ${message}`);
    }

    return await response.arrayBuffer();
  }

  protected createAbortController(timeout?: number): AbortController {
    const controller = new AbortController();
    const ms = Math.max(1, Math.round((timeout ?? this.timeout) * 1000));
    const timer = setTimeout(() => controller.abort(), ms);
    controller.signal.addEventListener('abort', () => clearTimeout(timer));
    return controller;
  }

  private resolveApiKey(apiKey?: string, apiKeyPath?: string): string {
    if (apiKey && apiKey.trim()) {
      return apiKey.trim();
    }

    const envKey = process.env.OPENAI_API_KEY?.trim();
    if (envKey) {
      return envKey;
    }

    const pathCandidate = this.determineKeyPath(apiKeyPath);
    if (!existsSync(pathCandidate)) {
      throw new Error(`OpenAI API key file not found: ${pathCandidate}`);
    }

    const contents = readFileSync(pathCandidate, 'utf8');
    const key = contents.trim();
    if (!key) {
      throw new Error(`OpenAI API key file is empty: ${pathCandidate}`);
    }
    return key;
  }

  private determineKeyPath(explicitPath?: string): string {
    if (explicitPath) {
      return explicitPath;
    }

    const envPath = process.env.OPENAI_API_KEY_PATH;
    if (envPath) {
      return envPath;
    }

    return OpenAIClientBase.defaultKeyPath;
  }

  private bufferToArrayBuffer(buffer: Buffer): ArrayBuffer {
    const { byteLength } = buffer;
    const arrayBuffer = new ArrayBuffer(byteLength);
    new Uint8Array(arrayBuffer).set(buffer.subarray(0, byteLength));
    return arrayBuffer;
  }
}
