import { OpenAIClientBase, OpenAIClientOptions } from './openaiBase';

type ResponseContent = {
  type?: string;
  text?: string;
};

type ResponseItem = {
  content?: ResponseContent[];
};

type ResponsePayload = {
  output?: ResponseItem[];
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
};

export class OpenAITextClient extends OpenAIClientBase {
  constructor(options: OpenAIClientOptions = {}) {
    super(options);
  }

  async generateText(
    model: string,
    prompt: string,
    timeout?: number,
    extraParams: Record<string, unknown> = {},
  ): Promise<string> {
    const payload: Record<string, unknown> = {
      model,
      input: prompt,
      ...extraParams,
    };

    const response = await this.postJson<ResponsePayload>('/v1/responses', payload, timeout);
    const text = this.extractText(response);
    if (text) {
      return text;
    }
    return JSON.stringify(response);
  }

  private extractText(response: ResponsePayload): string {
    const collected: string[] = [];

    if (response.output) {
      for (const item of response.output) {
        if (!item?.content) {
          continue;
        }
        for (const segment of item.content) {
          if (!segment) {
            continue;
          }
          if (segment.type === 'output_text' || segment.type === 'text') {
            const value = segment.text?.trim();
            if (value) {
              collected.push(value);
            }
          }
        }
      }
    }

    if (collected.length) {
      return collected.join('\n');
    }

    if (response.choices) {
      for (const choice of response.choices) {
        const content = choice?.message?.content;
        if (content) {
          collected.push(content);
        }
      }
    }

    return collected.join('\n');
  }
}
