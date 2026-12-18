import { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { step } from '../utils/step';
import { expect } from '@playwright/test';
import { TIMEOUTS } from '../config/timeouts';
import { tryOrFallback } from '../utils/resilience';
import { log } from '../utils/logger';

export class BuzzPage extends BasePage {
  // ---------- Locators ----------
  readonly postInput: Locator;
  readonly postButton: Locator;

  constructor(page: Page) {
    super(page);
    this.postInput = page.getByPlaceholder("What's on your mind?");
    this.postButton = page.getByRole('button', { name: 'Post', exact: true });
  }

  // ---------- Locators that take a value ----------

  /** The post that contains the message (first match: posts have nested cards). */
  post(message: string): Locator {
    return this.page.locator('.oxd-sheet', { hasText: message }).first();
  }

  // ---------- Actions ----------

  /**
   * Opens Buzz and waits for the newsfeed to load. The feed re-renders the
   * post box when it arrives, which wipes anything typed before that.
   */
  @step()
  async open() {
    try {
      await this.wait.forResponse('/buzz/feed', () => this.openMenu('Buzz'));
    } catch {
      // Precondition only: if the feed call isn't seen, createPost's own checks still protect the post.
      log.warn('Buzz newsfeed response not seen; continuing');
    }
  }

  /**
   * Posts the message and checks it appears in the feed.
   * Before: the text is still in the box right before clicking Post.
   * Fallback: if the post is not in the feed (the box was wiped and an empty
   * post was ignored), type and post again. It only reposts when the post is
   * NOT there, so it can't create a duplicate.
   */
  @step()
  async createPost(message: string) {
    const postOnce = async () => {
      await this.ui.fill(this.postInput, message, 'post text');
      await expect(this.postInput, 'post text should still be there before clicking Post').toHaveValue(message);
      this.lastToast = await this.wait.toastDuring(() => this.ui.click(this.postButton, 'Post button'));
      await expect(this.post(message)).toBeVisible({ timeout: TIMEOUTS.action });
    };
    await tryOrFallback(`post "${message}"`, postOnce, async () => {
      if (await this.ui.isVisible(this.post(message))) return; // it did post, just late
      await postOnce();
    });
  }
}
