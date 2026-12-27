const navToggle = document.querySelector(".nav-toggle");
const navLinks = document.querySelector(".nav-links");
const accountDialog = document.getElementById("account-dialog");
const accountDialogTitle = document.getElementById("account-dialog-title");
const authDialog = document.getElementById("auth-dialog");
const accountForm = document.getElementById("account-form");
const authForm = document.getElementById("auth-form");
const socialEditForm = document.getElementById("social-edit-form");
const accountStatus = document.getElementById("account-status");
const authStatus = document.getElementById("auth-status");
const engagementStatus = document.getElementById("engagement-status");
const accountOpen = document.getElementById("account-open");
const authOpen = document.getElementById("auth-open");
const signOutButton = document.getElementById("account-sign-out");
const authSignOutButton = document.getElementById("auth-sign-out");
const savedProfiles = document.getElementById("saved-profiles");
const savedProfileSelect = document.getElementById("saved-profile-select");
const authModeList = document.getElementById("auth-mode-list");
const authModeButtons = document.querySelectorAll(".auth-mode-button");
const authSubmitButton = document.getElementById("auth-submit");
const authPassword = document.getElementById("auth-password");
const authPasswordHint = document.getElementById("auth-password-hint");
const authSessionInfo = document.getElementById("auth-session-info");
const favoritesPanel = document.getElementById("favorites-panel");
const favoritesList = document.getElementById("favorites-list");
const creatorGrid = document.getElementById("creator-grid");
const authConfig = window.UGC_SUPABASE_CONFIG;
const accountsStorageKey = "ugc-demo-accounts";
const activeAccountStorageKey = "ugc-demo-active-account";
const guestLikesStorageKey = "ugc-demo-guest-likes";
const commentsStorageKey = "ugc-demo-comments";

const authOriginIsSecure = location.protocol === "https:" ||
  (location.protocol === "http:" && ["localhost", "127.0.0.1", "::1"].includes(location.hostname));
let supabaseClient = null;
let authUnavailableReason = "";
let activeAuthSession = null;
let authMode = "signup";

if (!authOriginIsSecure) {
  authUnavailableReason = "Supabase login requires localhost or HTTPS; this file preview cannot submit credentials.";
} else if (typeof window.supabase?.createClient !== "function") {
  authUnavailableReason = "The Supabase client could not load. Check your internet connection and reload.";
} else if (typeof authConfig?.url !== "string" || !authConfig.url.trim() ||
           typeof authConfig.publishableKey !== "string" || !authConfig.publishableKey.trim()) {
  authUnavailableReason = "Add your Supabase project URL and public publishable (or anon) key to supabase-config.js.";
} else {
  try {
    const projectUrl = new URL(authConfig.url);
    if (projectUrl.protocol !== "https:") {
      authUnavailableReason = "Your Supabase project URL must use HTTPS.";
    } else {
      supabaseClient = window.supabase.createClient(projectUrl.href, authConfig.publishableKey);
    }
  } catch (error) {
    console.error("Could not initialize Supabase authentication.", error);
    authUnavailableReason = "Supabase configuration is invalid. Check the project URL and public key.";
  }
}

const socialPlatforms = {
  twitch: { label: "Twitch", hosts: ["twitch.tv", "www.twitch.tv"] },
  youtube: { label: "YouTube", hosts: ["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"] },
  tiktok: { label: "TikTok", hosts: ["tiktok.com", "www.tiktok.com"] },
  instagram: { label: "Instagram", hosts: ["instagram.com", "www.instagram.com"] },
};

const featuredCreators = [
  { handle: "pixelpilot", name: "PixelPilot", game: "Movement & action games", color: "blue" },
  { handle: "novaquest", name: "NovaQuest", game: "Adventure & co-op", color: "orange" },
  { handle: "skybyte", name: "SkyByte", game: "Competitive highlights", color: "black" },
];

let demoAccounts = [];
let activeAccountHandle = null;
let guestLikedClips = [];
let commentsByClip = {};
let storageReady = true;

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validatedSocialUrl(platform, value) {
  if (typeof value !== "string" || value.trim() === "") {
    return null;
  }
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || !socialPlatforms[platform]?.hosts.includes(url.hostname.toLowerCase())) {
      return null;
    }
    return url.href;
  } catch {
    return null;
  }
}

function readSocialLinks(formData) {
  const socials = {};
  for (const [platform, details] of Object.entries(socialPlatforms)) {
    const value = String(formData.get(platform) ?? "").trim();
    if (!value) {
      continue;
    }
    const safeUrl = validatedSocialUrl(platform, value);
    if (!safeUrl) {
      return { error: `Enter a secure ${details.label} link from ${details.label}.` };
    }
    socials[platform] = safeUrl;
  }
  return { socials };
}

try {
  const savedAccounts = localStorage.getItem(accountsStorageKey);
  const savedActiveAccount = localStorage.getItem(activeAccountStorageKey);
  const savedGuestLikes = localStorage.getItem(guestLikesStorageKey);
  const savedComments = localStorage.getItem(commentsStorageKey);

  if (savedAccounts) {
    const parsedAccounts = JSON.parse(savedAccounts);
    if (!Array.isArray(parsedAccounts)) {
      throw new Error("Saved demo profiles are not in the expected format.");
    }
    demoAccounts = parsedAccounts.map((account) => {
      if (!isRecord(account) || typeof account.handle !== "string") {
        throw new Error("A saved demo profile is not in the expected format.");
      }
      return {
        ...account,
        following: Array.isArray(account.following) ? account.following : [],
        favorites: Array.isArray(account.favorites) ? account.favorites : [],
        likedClips: Array.isArray(account.likedClips) ? account.likedClips : [],
        socials: isRecord(account.socials)
          ? Object.fromEntries(
              Object.keys(socialPlatforms)
                .map((platform) => [platform, validatedSocialUrl(platform, account.socials[platform])])
                .filter(([, url]) => url),
            )
          : {},
      };
    });
  }
  if (demoAccounts.some((account) => account.handle === savedActiveAccount)) {
    activeAccountHandle = savedActiveAccount;
  }
  if (savedGuestLikes) {
    const parsedLikes = JSON.parse(savedGuestLikes);
    if (!Array.isArray(parsedLikes)) {
      throw new Error("Saved likes are not in the expected format.");
    }
    guestLikedClips = parsedLikes;
  }
  if (savedComments) {
    const parsedComments = JSON.parse(savedComments);
    if (!isRecord(parsedComments) || Object.values(parsedComments).some((items) => !Array.isArray(items))) {
      throw new Error("Saved comments are not in the expected format.");
    }
    commentsByClip = parsedComments;
  }
} catch (error) {
  storageReady = false;
  console.error("Could not load local demo data.", error);
}

function getActiveAccount() {
  return demoAccounts.find((account) => account.handle === activeAccountHandle) ?? null;
}

function setAccountStatus(message, isError = false) {
  accountStatus.textContent = message;
  accountStatus.classList.toggle("error", isError);
}

function setAuthStatus(message, isError = false) {
  authStatus.textContent = message;
  authStatus.classList.toggle("error", isError);
}

function renderAuthControls(session) {
  activeAuthSession = session;
  const isSignedIn = Boolean(session);
  authOpen.textContent = isSignedIn ? "My account" : "Create account / Log in";
  authSignOutButton.hidden = !isSignedIn;
  authModeList.hidden = isSignedIn;
  authForm.hidden = isSignedIn;
  authSessionInfo.hidden = !isSignedIn;
  authSessionInfo.textContent = isSignedIn ? `Signed in as ${session.user.email ?? "your account"}.` : "";
}

function setAuthMode(mode) {
  authMode = mode;
  const isSignUp = mode === "signup";
  authModeButtons.forEach((button) => {
    const isActive = button.dataset.authMode === mode;
    button.classList.toggle("active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });
  authSubmitButton.textContent = isSignUp ? "Create account" : "Log in";
  authPassword.autocomplete = isSignUp ? "new-password" : "current-password";
  if (isSignUp) {
    authPassword.minLength = 8;
    authPasswordHint.textContent = "Use at least 8 characters for a new account.";
  } else {
    authPassword.removeAttribute("minlength");
    authPasswordHint.textContent = "Enter the password for your account.";
  }
  setAuthStatus("");
}

function setEngagementStatus(message, isError = false) {
  engagementStatus.textContent = message;
  engagementStatus.classList.toggle("error", isError);
}

function saveAccounts() {
  if (!storageReady) {
    throw new Error("Browser storage is unavailable.");
  }
  localStorage.setItem(accountsStorageKey, JSON.stringify(demoAccounts));
}

function saveGuestLikes() {
  if (!storageReady) {
    throw new Error("Browser storage is unavailable.");
  }
  localStorage.setItem(guestLikesStorageKey, JSON.stringify(guestLikedClips));
}

function saveComments() {
  if (!storageReady) {
    throw new Error("Browser storage is unavailable.");
  }
  localStorage.setItem(commentsStorageKey, JSON.stringify(commentsByClip));
}

function renderSavedProfiles() {
  savedProfileSelect.replaceChildren();
  demoAccounts.forEach((account) => {
    const option = document.createElement("option");
    option.value = account.handle;
    option.textContent = `${account.name} (@${account.handle})`;
    savedProfileSelect.append(option);
  });
  savedProfiles.hidden = demoAccounts.length === 0;
}

function renderAccountControls() {
  const account = getActiveAccount();
  accountOpen.textContent = account ? `@${account.handle}` : "Join community";
  signOutButton.hidden = !account;
  accountForm.hidden = Boolean(account);
  socialEditForm.hidden = !account;
  accountDialogTitle.textContent = account ? "Your profile" : "Create your profile";
  if (account) {
    for (const platform of Object.keys(socialPlatforms)) {
      socialEditForm.elements.namedItem(platform).value = account.socials[platform] ?? "";
    }
  }
  renderFavorites(account);
}

function renderFavorites(account) {
  favoritesList.replaceChildren();
  favoritesPanel.hidden = !account;
  if (!account) {
    return;
  }

  const savedClips = account.favorites
    .map((clipId) => Array.from(clipCards).find((card) => card.dataset.clipId === clipId))
    .filter(Boolean);
  if (savedClips.length === 0) {
    const emptyMessage = document.createElement("li");
    emptyMessage.textContent = "No favorites saved yet.";
    favoritesList.append(emptyMessage);
    return;
  }

  savedClips.forEach((card) => {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.href = `#${card.id}`;
    link.textContent = card.querySelector("h3").textContent;
    link.addEventListener("click", () => accountDialog.close());
    item.append(link);
    favoritesList.append(item);
  });
}

function renderCreators() {
  const activeAccount = getActiveAccount();
  const creators = [
    ...featuredCreators,
    ...demoAccounts
      .filter((account) => account.handle !== activeAccountHandle)
      .map((account) => ({
        handle: account.handle,
        name: account.name,
        game: "Community player",
        color: "black",
        socials: account.socials,
      })),
  ];

  creatorGrid.replaceChildren();
  creators.forEach((creator) => {
    const isFollowing = activeAccount?.following.includes(creator.handle) ?? false;
    const card = document.createElement("article");
    card.className = "creator-card";

    const avatar = document.createElement("div");
    avatar.className = `creator-avatar ${creator.color}`;
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = creator.name.slice(0, 1).toUpperCase();

    const name = document.createElement("h3");
    name.textContent = creator.name;
    const handle = document.createElement("p");
    handle.className = "creator-handle";
    handle.textContent = `@${creator.handle}`;
    const game = document.createElement("p");
    game.className = "creator-game";
    game.textContent = creator.game;

    const followButton = document.createElement("button");
    followButton.className = `follow-button${isFollowing ? " following" : ""}`;
    followButton.type = "button";
    followButton.dataset.followHandle = creator.handle;
    followButton.textContent = isFollowing ? "Following" : "Follow";
    followButton.setAttribute(
      "aria-label",
      `${isFollowing ? "Unfollow" : "Follow"} ${creator.name}`,
    );
    followButton.addEventListener("click", () => toggleFollow(creator.handle));

    const details = document.createElement("div");
    details.className = "creator-details";
    details.append(name, handle, game);
    const socialLinks = document.createElement("div");
    socialLinks.className = "creator-social-links";
    for (const [platform, detailsForPlatform] of Object.entries(socialPlatforms)) {
      const url = validatedSocialUrl(platform, creator.socials?.[platform]);
      if (!url) {
        continue;
      }
      const link = document.createElement("a");
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = detailsForPlatform.label;
      socialLinks.append(link);
    }
    if (socialLinks.childElementCount > 0) {
      details.append(socialLinks);
    }
    card.append(avatar, details, followButton);
    creatorGrid.append(card);
  });
}

function setProfileSocialLinks(formData) {
  const result = readSocialLinks(formData);
  if (result.error) {
    setAccountStatus(result.error, true);
    return false;
  }
  const account = getActiveAccount();
  if (!account) {
    setAccountStatus("Create or choose a demo profile before adding social links.", true);
    return false;
  }
  const previousSocials = account.socials;
  account.socials = result.socials;
  try {
    saveAccounts();
    renderPage();
    setAccountStatus("Social links saved to this local profile.");
    return true;
  } catch (error) {
    account.socials = previousSocials;
    console.error("Could not save your social links.", error);
    setAccountStatus("Could not save your social links in this browser.", true);
    return false;
  }
}

function renderPage() {
  renderAccountControls();
  renderSavedProfiles();
  renderCreators();
  renderClipEngagement();
}

function openAccountDialog() {
  if (!storageReady) {
    setAccountStatus("Browser storage is unavailable, so demo profiles cannot be saved.", true);
  } else {
    setAccountStatus("");
  }
  accountDialog.showModal();
}

function openAuthDialog() {
  if (!activeAuthSession) {
    setAuthMode("signup");
    setAuthStatus(authUnavailableReason, Boolean(authUnavailableReason));
  } else {
    setAuthStatus("");
  }
  authDialog.showModal();
}

function toggleFollow(handle) {
  const account = getActiveAccount();
  if (!account) {
    openAccountDialog();
    setAccountStatus("Create or choose a demo profile before following players.");
    return;
  }

  const following = new Set(account.following);
  if (following.has(handle)) {
    following.delete(handle);
  } else {
    following.add(handle);
  }
  const previousFollowing = account.following;
  account.following = [...following];

  try {
    saveAccounts();
    renderPage();
  } catch (error) {
    account.following = previousFollowing;
    console.error("Could not save your follow list.", error);
    setEngagementStatus("Could not save your follow list in this browser.", true);
  }
}

function toggleLike(clipId) {
  const account = getActiveAccount();
  const previousAccountLikes = account ? account.likedClips : null;
  const previousGuestLikes = guestLikedClips;
  const wasLiked = (account?.likedClips.includes(clipId) ?? false) || guestLikedClips.includes(clipId);

  if (wasLiked) {
    if (account) {
      account.likedClips = account.likedClips.filter((id) => id !== clipId);
    }
    guestLikedClips = guestLikedClips.filter((id) => id !== clipId);
  } else if (account) {
    account.likedClips = [...account.likedClips, clipId];
  } else {
    guestLikedClips = [...guestLikedClips, clipId];
  }

  try {
    if (account) {
      saveAccounts();
    }
    if (wasLiked ? previousGuestLikes.includes(clipId) : !account) {
      saveGuestLikes();
    }
    renderClipEngagement();
    setEngagementStatus("");
  } catch (error) {
    if (account) {
      account.likedClips = previousAccountLikes;
    }
    guestLikedClips = previousGuestLikes;
    console.error("Could not save your like.", error);
    setEngagementStatus("Could not save your like in this browser.", true);
  }
}

function toggleFavorite(clipId) {
  const account = getActiveAccount();
  if (!account) {
    openAccountDialog();
    setAccountStatus("Create or choose a demo profile to save favorites.");
    return;
  }

  const wasFavorite = account.favorites.includes(clipId);
  const previousFavorites = account.favorites;
  account.favorites = wasFavorite
    ? account.favorites.filter((id) => id !== clipId)
    : [...account.favorites, clipId];

  try {
    saveAccounts();
    renderClipEngagement();
    renderFavorites(account);
    setEngagementStatus("");
  } catch (error) {
    account.favorites = previousFavorites;
    console.error("Could not save your favorites.", error);
    setEngagementStatus("Could not save favorites in this browser.", true);
  }
}

async function shareClip(cardId, clipTitle) {
  const clipUrl = new URL(`#${cardId}`, window.location.href);
  const isLocalPreview = clipUrl.protocol === "file:";
  const shareData = {
    title: `${clipTitle} | Unique Gamer Clips`,
    text: `Check out "${clipTitle}" on Unique Gamer Clips.`,
    url: clipUrl.href,
  };

  if (!isLocalPreview && typeof navigator.share === "function") {
    try {
      await navigator.share(shareData);
      setEngagementStatus(`Shared "${clipTitle}".`);
      return;
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        return;
      }
      console.error("Could not open the browser share sheet.", error);
    }
  }

  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(clipUrl.href);
      setEngagementStatus(
        isLocalPreview
          ? "Local preview link copied; host the site so others can open it."
          : `Link to "${clipTitle}" copied to the clipboard.`,
      );
      return;
    } catch (error) {
      console.error("Could not copy the clip link.", error);
    }
  }

  const manualLink = window.prompt(`Copy the link to "${clipTitle}" and share it:`, clipUrl.href);
  if (manualLink === null) {
    setEngagementStatus(isLocalPreview ? "Host the site to share clips with others." : "Clip sharing canceled.");
    return;
  }
  setEngagementStatus(
    isLocalPreview
      ? "Local preview link is ready; host the site so others can open it."
      : "Clip link is ready to copy.",
  );
}

const clipCards = document.querySelectorAll(".clip-card");
const clipEngagement = new Map();

function setupClipEngagement() {
  clipCards.forEach((card) => {
    const clipId = card.dataset.clipId;
    const clipTitle = card.querySelector("h3").textContent;
    const baseLikes = Number(card.dataset.baseLikes) || 0;
    const body = card.querySelector(".clip-body");

    const actions = document.createElement("div");
    actions.className = "clip-actions";
    const likeButton = document.createElement("button");
    likeButton.className = "like-button";
    likeButton.type = "button";
    likeButton.addEventListener("click", () => toggleLike(clipId));
    const favoriteButton = document.createElement("button");
    favoriteButton.className = "favorite-button";
    favoriteButton.type = "button";
    favoriteButton.addEventListener("click", () => toggleFavorite(clipId));
    const shareButton = document.createElement("button");
    shareButton.className = "share-button";
    shareButton.type = "button";
    shareButton.textContent = "Share";
    shareButton.setAttribute("aria-label", `Share ${clipTitle}`);
    shareButton.addEventListener("click", () => shareClip(card.id, clipTitle));
    actions.append(likeButton, favoriteButton, shareButton);

    const comments = document.createElement("details");
    comments.className = "clip-comments";
    const summary = document.createElement("summary");
    const commentList = document.createElement("ul");
    commentList.className = "comment-list";
    commentList.setAttribute("aria-live", "polite");
    const form = document.createElement("form");
    form.className = "comment-form";
    const textarea = document.createElement("textarea");
    textarea.rows = 2;
    textarea.maxLength = 280;
    textarea.required = true;
    textarea.placeholder = "Write a comment...";
    textarea.setAttribute("aria-label", `Comment on ${clipTitle}`);
    const submitButton = document.createElement("button");
    submitButton.className = "comment-submit";
    submitButton.type = "submit";
    submitButton.textContent = "Comment";
    form.append(textarea, submitButton);
    comments.append(summary, commentList, form);
    body.append(actions, comments);

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const account = getActiveAccount();
      if (!account) {
        openAccountDialog();
        setAccountStatus("Create or choose a demo profile before commenting.");
        return;
      }

      const text = textarea.value.trim();
      if (!text) {
        textarea.focus();
        return;
      }
      const previousComments = commentsByClip[clipId];
      commentsByClip[clipId] = [...(previousComments ?? []), {
        name: account.name,
        handle: account.handle,
        text,
        createdAt: new Date().toISOString(),
      }];
      try {
        saveComments();
        textarea.value = "";
        renderClipEngagement();
        comments.open = true;
        setEngagementStatus("");
      } catch (error) {
        if (previousComments) {
          commentsByClip[clipId] = previousComments;
        } else {
          delete commentsByClip[clipId];
        }
        console.error("Could not save your comment.", error);
        setEngagementStatus("Could not save your comment in this browser.", true);
      }
    });

    clipEngagement.set(clipId, {
      baseLikes,
      comments,
      commentList,
      favoriteButton,
      likeButton,
      summary,
      title: clipTitle,
    });
  });
}

function renderClipEngagement() {
  const activeAccount = getActiveAccount();
  clipEngagement.forEach((ui, clipId) => {
    const accountLiked = activeAccount?.likedClips.includes(clipId) ?? false;
    const guestLiked = guestLikedClips.includes(clipId);
    const likeCount = ui.baseLikes +
      demoAccounts.filter((account) => account.likedClips.includes(clipId)).length +
      (guestLiked ? 1 : 0);
    ui.likeButton.classList.toggle("liked", accountLiked || guestLiked);
    ui.likeButton.setAttribute("aria-pressed", String(accountLiked || guestLiked));
    ui.likeButton.textContent = `👍 ${likeCount}`;
    ui.likeButton.setAttribute("aria-label", `${accountLiked || guestLiked ? "Unlike" : "Like"} ${ui.title}, ${likeCount} likes`);

    const isFavorite = activeAccount?.favorites.includes(clipId) ?? false;
    ui.favoriteButton.classList.toggle("saved", isFavorite);
    ui.favoriteButton.textContent = isFavorite ? "★ Saved" : "☆ Favorite";
    ui.favoriteButton.setAttribute("aria-pressed", String(isFavorite));
    ui.favoriteButton.setAttribute(
      "aria-label",
      activeAccount
        ? `${isFavorite ? "Remove" : "Add"} ${ui.title} ${isFavorite ? "from" : "to"} favorites`
        : `Sign in to save ${ui.title} to favorites`,
    );

    const comments = commentsByClip[clipId] ?? [];
    ui.summary.textContent = `Comments (${comments.length})`;
    ui.commentList.replaceChildren();
    if (comments.length === 0) {
      const emptyMessage = document.createElement("li");
      emptyMessage.className = "comment-empty";
      emptyMessage.textContent = "No comments yet.";
      ui.commentList.append(emptyMessage);
    } else {
      comments.forEach((comment) => {
        const item = document.createElement("li");
        const author = document.createElement("strong");
        author.textContent = `${comment.name} (@${comment.handle})`;
        const text = document.createElement("p");
        text.textContent = comment.text;
        item.append(author, text);
        ui.commentList.append(item);
      });
    }
  });
}

navToggle?.addEventListener("click", () => {
  const isOpen = navLinks.classList.toggle("open");
  navToggle.setAttribute("aria-expanded", String(isOpen));
});

document.querySelectorAll(".nav-links a").forEach((link) => {
  link.addEventListener("click", () => {
    navLinks.classList.remove("open");
    navToggle?.setAttribute("aria-expanded", "false");
  });
});

accountOpen.addEventListener("click", openAccountDialog);
authOpen.addEventListener("click", openAuthDialog);
document.getElementById("auth-close").addEventListener("click", () => {
  authDialog.close();
});

authModeButtons.forEach((button) => {
  button.addEventListener("click", () => setAuthMode(button.dataset.authMode));
});

authForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!supabaseClient) {
    setAuthStatus(authUnavailableReason, true);
    return;
  }

  const formData = new FormData(authForm);
  const email = String(formData.get("email")).trim();
  const password = String(formData.get("password"));
  authSubmitButton.disabled = true;

  try {
    const result = authMode === "signup"
      ? await supabaseClient.auth.signUp({ email, password })
      : await supabaseClient.auth.signInWithPassword({ email, password });
    if (result.error) {
      throw result.error;
    }

    authForm.reset();
    if (authMode === "signup" && !result.data.session) {
      setAuthStatus("Account created. Check your email to confirm before logging in.");
    } else {
      setAuthStatus(authMode === "signup" ? "Account created and logged in." : "Logged in successfully.");
      authDialog.close();
    }
  } catch (error) {
    console.error("Supabase account action failed.", error);
    setAuthStatus(error instanceof Error ? error.message : "Could not complete the account action.", true);
  } finally {
    authSubmitButton.disabled = false;
  }
});

authSignOutButton.addEventListener("click", async () => {
  if (!supabaseClient) {
    setAuthStatus(authUnavailableReason, true);
    authDialog.showModal();
    return;
  }
  authSignOutButton.disabled = true;
  try {
    const { error } = await supabaseClient.auth.signOut();
    if (error) {
      throw error;
    }
    setAuthStatus("You are logged out.");
  } catch (error) {
    console.error("Supabase sign-out failed.", error);
    setAuthStatus(error instanceof Error ? error.message : "Could not log out.", true);
    authDialog.showModal();
  } finally {
    authSignOutButton.disabled = false;
  }
});

signOutButton.addEventListener("click", () => {
  try {
    localStorage.removeItem(activeAccountStorageKey);
    activeAccountHandle = null;
    renderPage();
  } catch (error) {
    console.error("Could not sign out of the local demo profile.", error);
    setAccountStatus("Could not update the active profile in this browser.", true);
  }
});

document.getElementById("account-close").addEventListener("click", () => {
  accountDialog.close();
});

document.getElementById("use-profile").addEventListener("click", () => {
  const handle = savedProfileSelect.value;
  if (!demoAccounts.some((account) => account.handle === handle)) {
    setAccountStatus("Choose a saved profile first.", true);
    return;
  }
  try {
    localStorage.setItem(activeAccountStorageKey, handle);
    activeAccountHandle = handle;
    renderPage();
    accountDialog.close();
  } catch (error) {
    console.error("Could not activate the local demo profile.", error);
    setAccountStatus("Could not activate that profile in this browser.", true);
  }
});

accountForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const formData = new FormData(accountForm);
  const name = String(formData.get("displayName")).trim();
  const handle = String(formData.get("handle")).trim().toLowerCase();
  const socialResult = readSocialLinks(formData);

  if (!storageReady) {
    setAccountStatus("Browser storage is unavailable, so demo profiles cannot be saved.", true);
    return;
  }
  if (socialResult.error) {
    setAccountStatus(socialResult.error, true);
    return;
  }
  if (featuredCreators.some((creator) => creator.handle === handle) ||
      demoAccounts.some((account) => account.handle === handle)) {
    setAccountStatus("That username is already in use. Try another one.", true);
    return;
  }

  const account = {
    name,
    handle,
    following: [],
    favorites: [],
    likedClips: [],
    socials: socialResult.socials,
  };
  demoAccounts.push(account);
  try {
    saveAccounts();
    localStorage.setItem(activeAccountStorageKey, handle);
    activeAccountHandle = handle;
    accountForm.reset();
    renderPage();
    accountDialog.close();
  } catch (error) {
    demoAccounts = demoAccounts.filter((savedAccount) => savedAccount !== account);
    console.error("Could not create the local demo profile.", error);
    setAccountStatus("Could not save your profile in this browser.", true);
  }
});

socialEditForm.addEventListener("submit", (event) => {
  event.preventDefault();
  setProfileSocialLinks(new FormData(socialEditForm));
});

const topClipsList = document.getElementById("top-clips-list");
const periodButtons = document.querySelectorAll(".period-button");
const viewDatasetKeys = {
  "24h": "views-24h",
  week: "viewsWeek",
  month: "viewsMonth",
  all: "viewsAll",
};

function renderTopClips(period) {
  const datasetKey = viewDatasetKeys[period];
  if (!datasetKey) {
    throw new Error(`Unknown top-clips period: ${period}`);
  }

  const rankedClips = Array.from(clipCards)
    .map((card) => ({
      card,
      title: card.querySelector("h3").textContent,
      views: Number(card.dataset[datasetKey]),
    }))
    .sort((first, second) => second.views - first.views || first.title.localeCompare(second.title))
    .slice(0, 3);

  topClipsList.replaceChildren();
  rankedClips.forEach(({ card, title, views }, index) => {
    const formattedViews = new Intl.NumberFormat(undefined, {
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(views);
    const link = document.createElement("a");
    link.className = "top-clip-card";
    link.href = `#${card.id}`;
    link.setAttribute("aria-label", `View number ${index + 1}: ${title}, ${formattedViews} views`);

    const thumbnail = document.createElement("div");
    const sourceThumbnail = card.querySelector(".clip-thumbnail");
    thumbnail.classList.add(
      "top-clip-thumbnail",
      ...Array.from(sourceThumbnail.classList).filter((className) => className.startsWith("thumbnail-")),
    );
    const rank = document.createElement("span");
    rank.className = "top-clip-rank";
    rank.textContent = `#${index + 1}`;
    thumbnail.append(rank);

    const details = document.createElement("div");
    details.className = "top-clip-details";
    const category = document.createElement("span");
    category.className = "top-clip-category";
    category.textContent = card.querySelector(".clip-tag").textContent;
    const heading = document.createElement("h3");
    heading.textContent = title;
    const viewCount = document.createElement("p");
    viewCount.textContent = `${formattedViews} views`;
    details.append(category, heading, viewCount);
    link.append(thumbnail, details);
    topClipsList.append(link);
  });

  periodButtons.forEach((button) => {
    const isActive = button.dataset.period === period;
    button.classList.toggle("active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });
}

periodButtons.forEach((button) => {
  button.addEventListener("click", () => renderTopClips(button.dataset.period));
});

const filterButtons = document.querySelectorAll(".filter-button");

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    filterButtons.forEach((item) => item.classList.remove("active"));
    button.classList.add("active");

    const filter = button.dataset.filter;
    clipCards.forEach((card) => {
      card.classList.toggle("hidden", filter !== "all" && card.dataset.category !== filter);
    });
  });
});

document.querySelectorAll(".play-button").forEach((button) => {
  button.addEventListener("click", () => {
    button.classList.toggle("playing");
  });
});

document.getElementById("year").textContent = new Date().getFullYear();
setupClipEngagement();
renderTopClips("all");
renderPage();
renderAuthControls(null);
if (supabaseClient) {
  supabaseClient.auth.onAuthStateChange((_event, session) => {
    renderAuthControls(session);
  });
}
