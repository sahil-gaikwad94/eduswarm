import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanRichMarkdown, figureCaption } from './richText';

test('broken trailing markdown links never leak into the reader', () => {
  assert.equal(cleanRichMarkdown('A paragraph. [source](ht'), 'A paragraph.');
  assert.equal(cleanRichMarkdown('Text ](https://exa'), 'Text');
  assert.equal(cleanRichMarkdown('Keep [this](https://example.com) link.'), 'Keep [this](https://example.com) link.');
  assert.equal(cleanRichMarkdown('Line one  \nLine two'), 'Line one\nLine two');
});

test('figure captions are single-sourced and never URLs', () => {
  assert.equal(figureCaption(''), '');
  assert.equal(figureCaption('https://example.com/chart.png'), '');
  assert.equal(figureCaption('Latency by region Latency by region'), 'Latency by region');
  assert.equal(figureCaption('Latency by region'), 'Latency by region');
});
