const COOLDOWN_TYPES = ["daily", "weekly", "monthly", "yearly"];

function assertRequiredString(value, label) {
  if (value === undefined || value === null || value === "") {
    throw new Error(`[Economy] ${label} is required`);
  }

  if (typeof value !== "string") {
    throw new Error(`[Economy] ${label} must be a string`);
  }

  if (value.trim() === "") {
    throw new Error(`[Economy] ${label} is required`);
  }
}

function assertAmount(amount) {
  if (amount === undefined || amount === null) {
    throw new Error("[Economy] Amount is required");
  }

  if (typeof amount !== "number" || !Number.isFinite(amount)) {
    throw new Error("[Economy] Amount must be a number");
  }

  if (amount < 0) {
    throw new Error("[Economy] Amount must be greater than or equal to 0");
  }
}

function assertCooldownType(type) {
  if (!COOLDOWN_TYPES.includes(type)) {
    throw new Error('[Economy] Cooldown type must be "daily", "weekly", "monthly", or "yearly"');
  }
}

function assertCooldownMs(cooldownMs) {
  if (typeof cooldownMs !== "number" || !Number.isFinite(cooldownMs)) {
    throw new Error("[Economy] Cooldown must be a number");
  }

  if (cooldownMs < 0) {
    throw new Error("[Economy] Cooldown must be greater than or equal to 0");
  }
}

function assertTimestamp(timestamp) {
  if (typeof timestamp !== "number" || !Number.isFinite(timestamp)) {
    throw new Error("[Economy] Timestamp must be a number");
  }

  if (timestamp < 0) {
    throw new Error("[Economy] Timestamp must be greater than or equal to 0");
  }
}

function guildPath(guildID) {
  return guildID;
}

function userPath(guildID, userID) {
  return `${guildID}.users.user-${userID}`;
}

async function ensureGuildExists(db, guildID) {
  if (!(await db.has(guildPath(guildID)))) {
    throw new Error(`[Economy] Guild ${guildID} does not exist`);
  }
}

async function ensureUserExists(db, guildID, userID) {
  if (!(await db.has(userPath(guildID, userID)))) {
    throw new Error(`[Economy] User ${userID} does not exist`);
  }
}

function getUserDefaults(config = {}) {
  return {
    balance: config.balance ?? 0,
    bank: config.bank ?? 0,
    daily: {
      last: config.daily?.last ?? 0,
      cooldown: config.daily?.cooldown ?? config.cooldowns?.daily ?? 0,
    },
    weekly: {
      last: config.weekly?.last ?? 0,
      cooldown: config.weekly?.cooldown ?? config.cooldowns?.weekly ?? 0,
    },
    monthly: {
      last: config.monthly?.last ?? 0,
      cooldown: config.monthly?.cooldown ?? config.cooldowns?.monthly ?? 0,
    },
    yearly: {
      last: config.yearly?.last ?? 0,
      cooldown: config.yearly?.cooldown ?? config.cooldowns?.yearly ?? 0,
    },
    inventory: {
      items: config.inventory?.items ?? {},
      max: {
        items: config.inventory?.max?.items ?? 0,
        slots: config.inventory?.max?.slots ?? 0,
      },
    },
    settings: {
      avatar: config.avatar ?? false,
      tag: config.tag ?? false,
      level: config.level ?? false,
      xp: config.xp ?? false,
    },
  };
}

function mergeUserData(current, patch = {}) {
  return {
    balance: patch.balance ?? current.balance,
    bank: patch.bank ?? current.bank,
    daily: {
      last: patch.daily?.last ?? current.daily?.last ?? 0,
      cooldown: patch.daily?.cooldown ?? current.daily?.cooldown ?? 0,
    },
    weekly: {
      last: patch.weekly?.last ?? current.weekly?.last ?? 0,
      cooldown: patch.weekly?.cooldown ?? current.weekly?.cooldown ?? 0,
    },
    monthly: {
      last: patch.monthly?.last ?? current.monthly?.last ?? 0,
      cooldown: patch.monthly?.cooldown ?? current.monthly?.cooldown ?? 0,
    },
    yearly: {
      last: patch.yearly?.last ?? current.yearly?.last ?? 0,
      cooldown: patch.yearly?.cooldown ?? current.yearly?.cooldown ?? 0,
    },
    inventory: {
      items: patch.inventory?.items ?? current.inventory?.items ?? {},
      max: {
        items: patch.inventory?.max?.items ?? current.inventory?.max?.items ?? 0,
        slots: patch.inventory?.max?.slots ?? current.inventory?.max?.slots ?? 0,
      },
    },
    settings: {
      avatar: patch.avatar ?? current.settings?.avatar ?? false,
      tag: patch.tag ?? current.settings?.tag ?? false,
      level: patch.level ?? current.settings?.level ?? false,
      xp: patch.xp ?? current.settings?.xp ?? false,
    },
  };
}

function computeCooldownState(userData, cooldownType, now) {
  const slot = userData[cooldownType] || { last: 0, cooldown: 0 };
  const last = Number(slot.last) || 0;
  const cooldown = Number(slot.cooldown) || 0;

  if (last <= 0) {
    return {
      type: cooldownType,
      last,
      cooldown,
      nextAvailableAt: now,
      remainingMs: 0,
      isReady: true,
    };
  }

  const nextAvailableAt = last + cooldown;
  const remainingMs = Math.max(0, nextAvailableAt - now);

  return {
    type: cooldownType,
    last,
    cooldown,
    nextAvailableAt,
    remainingMs,
    isReady: remainingMs === 0,
  };
}

module.exports = {
  COOLDOWN_TYPES,
  assertAmount,
  assertCooldownMs,
  assertCooldownType,
  assertRequiredString,
  assertTimestamp,
  computeCooldownState,
  ensureGuildExists,
  ensureUserExists,
  getUserDefaults,
  guildPath,
  mergeUserData,
  userPath,
};
