const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Drizzle migrations are .sql files; the privacy policy is a .md file.
config.resolver.sourceExts.push('sql', 'md');

module.exports = config;
