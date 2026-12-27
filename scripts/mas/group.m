// Node-API keeps this bridge independent of Electron's V8 ABI. The renderer
// cannot supply a path or choose another App Group.
#import <Foundation/Foundation.h>
#include <node_api.h>

static napi_value directory(napi_env env, napi_callback_info info) {
  @autoreleasepool {
    NSString *identifier = [[NSBundle mainBundle] objectForInfoDictionaryKey:@"KitveiStudyGroup"];
    if (identifier.length) {
      NSURL *container = [[NSFileManager defaultManager]
        containerURLForSecurityApplicationGroupIdentifier:identifier];
      napi_value result;
      if (container.isFileURL && container.path.isAbsolutePath &&
          napi_create_string_utf8(env, container.path.UTF8String, NAPI_AUTO_LENGTH, &result) == napi_ok)
        return result;
    }
    napi_throw_error(env, NULL, "Cannot access the shared Kitvei Kodesh App Group.");
    return NULL;
  }
}

NAPI_MODULE_INIT() {
  napi_property_descriptor method = {
    .utf8name = "directory", .method = directory, .attributes = napi_default
  };
  if (napi_define_properties(env, exports, 1, &method) != napi_ok) return NULL;
  return exports;
}
