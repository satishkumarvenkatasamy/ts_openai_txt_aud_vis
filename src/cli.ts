#!/usr/bin/env node
import { writeFile } from 'fs/promises';
import path from 'path';

import { OpenAIAudioClient } from './openaiAudio';
import { OpenAITextClient } from './openaiText';
import { OpenAIVisionClient } from './openaiVision';

type RawArgs = Record<string, string | boolean>;

function parseArgs(argv: string[]): RawArgs {
  const result: RawArgs = {};

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (!token.startsWith('--')) {
      continue;
    }

    const trimmed = token.slice(2);
    const equalsIndex = trimmed.indexOf('=');

    if (equalsIndex >= 0) {
      const key = trimmed.slice(0, equalsIndex);
      const value = trimmed.slice(equalsIndex + 1);
      result[key] = value;
      continue;
    }

    const next = argv[index + 1];
    if (next && !next.startsWith('--')) {
      result[trimmed] = next;
      index += 1;
    } else {
      result[trimmed] = true;
    }
  }

  return result;
}

function getArg(args: RawArgs, ...aliases: string[]): string | undefined {
  for (const alias of aliases) {
    const value = args[alias];
    if (value !== undefined) {
      return typeof value === 'string' ? value : String(value);
    }
  }
  return undefined;
}

async function run(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));

  const mode = getArg(args, 'mode');
  if (!mode) {
    throw new Error('Missing required option --mode');
  }

  if (mode === 'text') {
    const prompt = getArg(args, 'prompt');
    if (!prompt) {
      throw new Error('--prompt is required for text mode');
    }
    const model = getArg(args, 'model') ?? 'gpt-4o';

    const client = new OpenAITextClient();
    const answer = await client.generateText(model, prompt);
    console.log('Answer is:');
    console.log(answer);
    return;
  }

  if (mode === 'vision') {
    const prompt = getArg(args, 'prompt');
    if (!prompt) {
      throw new Error('--prompt is required for vision mode');
    }

    const model = getArg(args, 'model') ?? 'gpt-image-1';
    const size = getArg(args, 'size') ?? '1024x1024';
    const responseFormat = getArg(args, 'response-format', 'responseFormat') ?? 'b64_json';
    const outputPath = getArg(args, 'output-path', 'outputPath');

    const client = new OpenAIVisionClient();
    const result = await client.generateImage(
      prompt,
      model,
      size,
      responseFormat,
      outputPath,
    );

    if (Array.isArray(result)) {
      if (outputPath) {
        console.log(`Saved generated image to ${outputPath}`);
      } else {
        console.log(`Received ${result.length} image payload(s) in-memory`);
      }
    } else {
      console.log('Received response dictionary:');
      console.log(result);
    }
    return;
  }

  if (mode === 'audio') {
    const audioPath = getArg(args, 'audio-path', 'audioPath');
    const text = getArg(args, 'text');
    const model = getArg(args, 'model');
    const voice = getArg(args, 'voice') ?? 'alloy';
    const audioFormat = getArg(args, 'audio-format', 'audioFormat') ?? 'mp3';
    const outputPath = getArg(args, 'output-path', 'outputPath');

    const client = new OpenAIAudioClient();

    if (audioPath) {
      const modelName = model ?? 'gpt-4o-transcribe';
      const transcriptResponse = await client.transcribe(audioPath, modelName);
      const transcriptValue = (transcriptResponse as { text?: string }).text;
      const transcript = transcriptValue ?? JSON.stringify(transcriptResponse);
      console.log('Transcription result:');
      console.log(transcript);
      return;
    }

    if (text) {
      const modelName = model ?? 'gpt-4o-mini-tts';
      if (outputPath) {
        await client.generateSpeech(text, modelName, voice, audioFormat, outputPath);
        console.log(`Saved generated speech to ${outputPath}`);
      } else {
        const target = path.resolve(`speech_output.${audioFormat}`);
        const audioBytes = await client.generateSpeech(text, modelName, voice, audioFormat);
        await writeFile(target, audioBytes);
        console.log(`Saved generated speech to ${target}`);
      }
      return;
    }

    throw new Error('Provide either --audio-path (for transcription) or --text (for speech synthesis) in audio mode');
  }

  throw new Error(`Unsupported mode: ${mode}`);
}

run().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
