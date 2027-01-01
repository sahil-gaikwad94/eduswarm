/**
 * Canonical resource identity (Phase 5 slice): the same resource arriving
 * through Craft or Discovery pipelines must get the same canonicalId, and
 * quality fields must never claim checks that never ran.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canonicalResourceId, fromCraftFeedItem, fromStoredCandidate, sameCanonicalResource,
} from './canonical.js';
import { sourceQuality } from './ranking.js';
import type { StoredCandidate } from './schemas.js';

function candidate(overrides: Partial<StoredCandidate> = {}): StoredCandidate {
  return {
    id: 'cand_1', provider: 'rss', providerItemId: 'guid-1',
    canonicalUrl: 'https://example.com/post', canonicalKey: 'example.com/post',
    title: 'A post', publisher: 'Example',
    description: 'desc', contentType: 'article', trustTier: 'medium',
    topics: [], modules: [], availability: 'verified',
    firstSeenAt: '2027-01-01T00:00:00.000Z', lastCheckedAt: '2027-01-01T00:00:00.000Z',
    ...overrides,
  } as StoredCandidate;
}

test('provider-native ids win: arXiv abs/pdf and DOI forms unify', () => {
  const abs = canonicalResourceId({ provider: 'arxiv', canonicalUrl: 'https://arxiv.org/abs/1905.12345v2' });
  const pdf = canonicalResourceId({ provider: 'arxiv', canonicalUrl: 'https://arxiv.org/pdf/1905.12345' });
  assert.equal(abs, 'arxiv:1905.12345');
  assert.equal(abs, pdf);
  assert.equal(
    canonicalResourceId({ provider: 'rss', canonicalUrl: 'https://doi.org/10.1000/XYZ123' }),
    'doi:10.1000/xyz123',
  );
});

test('github repo and youtube video forms unify', () => {
  assert.equal(
    canonicalResourceId({ canonicalUrl: 'https://github.com/Owner/Repo/' }),
    canonicalResourceId({ canonicalUrl: 'https://www.github.com/owner/repo?utm_source=x#readme' }),
  );
  assert.equal(
    canonicalResourceId({ canonicalUrl: 'https://www.youtube.com/watch?v=abc123XYZ_-&t=42s' }),
    canonicalResourceId({ canonicalUrl: 'https://youtu.be/abc123XYZ_-' }),
  );
});

test('same article via two RSS feeds (different guids) is one resource', () => {
  const a = fromStoredCandidate(candidate({ providerItemId: 'feed-a-guid' }));
  const b = fromStoredCandidate(candidate({
    providerItemId: 'feed-b-guid',
    canonicalUrl: 'http://www.example.com/post/?utm_medium=email#frag',
    canonicalKey: 'example.com/post',
  }));
  assert.equal(a.canonicalId, b.canonicalId);
  assert.equal(sameCanonicalResource(a, b), true);
  const other = fromStoredCandidate(candidate({ canonicalUrl: 'https://example.com/other', canonicalKey: 'example.com/other' }));
  assert.equal(sameCanonicalResource(a, other), false);
});

test('craft feed items map to the same identity as discovery candidates', () => {
  const fromDiscovery = fromStoredCandidate(candidate());
  const fromCraft = fromCraftFeedItem({
    id: 'feed_99', canonicalUrl: 'https://example.com/post?utm_campaign=hn',
    url: 'https://example.com/post', title: 'A post', sourceId: 'src-1',
    sourceName: 'Example', sourceKind: 'rss', summary: 'desc', tags: [],
    publishedAt: '2027-01-01T00:00:00.000Z', fetchedAt: '2027-01-01T00:00:00.000Z',
  });
  assert.equal(fromCraft.canonicalId, fromDiscovery.canonicalId);
  assert.equal(fromCraft.quality.sourceReputation, 'unknown', 'craft items carry no trust tier — never invented');
});

test('quality honesty: metadata-listed never claims a link check', () => {
  const listed = fromStoredCandidate(candidate({ availability: 'verified' }));
  assert.equal(listed.quality.linkReachability, 'unknown');
  assert.equal(listed.quality.lastCheckedAt, null);
  assert.equal(listed.quality.contentSubstance, 'unknown');
  const unavailable = fromStoredCandidate(candidate({ availability: 'unavailable' }));
  assert.equal(unavailable.quality.linkReachability, 'unavailable');
});

test('source quality ignores metadata-listed availability (axes stay separate)', () => {
  const verified = candidate({ availability: 'verified', trustTier: 'medium' });
  const unverified = candidate({ availability: 'unverified', trustTier: 'medium' });
  assert.equal(sourceQuality(verified), sourceQuality(unverified));
  const unavailable = candidate({ availability: 'unavailable', trustTier: 'high' });
  assert.equal(sourceQuality(unavailable), 0.2, 'provider-reported unavailable still caps');
});
