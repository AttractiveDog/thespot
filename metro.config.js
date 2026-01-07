const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Configure socket.io-client for React Native
config.resolver.sourceExts = [...config.resolver.sourceExts, 'cjs'];

// Exclude Node.js specific modules
config.resolver.resolveRequest = (context, moduleName, platform) => {
  // Exclude Node.js websocket transport
  if (moduleName.includes('websocket.node.js')) {
    return {
      type: 'empty',
    };
  }
  
  // Exclude Node.js polling transport  
  if (moduleName.includes('polling-xhr.node.js')) {
    return {
      type: 'empty',
    };
  }

  // Default resolver
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
