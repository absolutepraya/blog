import assert from 'node:assert/strict';
import { test } from 'node:test';
import { redirectPath } from '../worker/redirects.js';

test('the posts section list redirects to the home page', () => {
  assert.equal(redirectPath('/posts/'), '/');
  assert.equal(redirectPath('/posts'), '/');
});

test('posts, feeds and other pages are not redirected', () => {
  assert.equal(redirectPath('/'), null);
  assert.equal(redirectPath('/posts/hermes-agent-setup/'), null);
  assert.equal(redirectPath('/posts/index.xml'), null);
  assert.equal(redirectPath('/about/'), null);
});
