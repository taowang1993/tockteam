#pragma once
#include "user-raycast-menu-svg.h"
#include "user-raycast-menu-svg-style.h"
#include "user-raycast-menu-svg-primitives.h"
#include <functional>

namespace UserRaycastMenuSVGFont {
struct Context {
  NSDictionary *style;
  std::optional<double> ex;
};
struct Request {
  NSArray *family;
  double size,weight;
};
using Query=std::function<std::optional<double>(const Request&)>;
// Reservations are synchronous on the walk's thread. Retained copies expire
// when the provider returns; they never extend a Resources lifetime.
using Reserve=std::function<bool(size_t)>;
using Provider=std::function<std::optional<double>(const Request&,const Reserve&)>;
inline std::optional<Request> request(NSDictionary *style) {
  id size=style[@"font-size"],weight=style[@"font-weight"],family=style[@"font-family"];
  if (!UserRaycastMenuSVG::length(size,true) || ![size[1] isEqual:@"px"]
    || !UserRaycastMenuSVG::number(weight,1,1000) || !UserRaycastMenuSVG::fontFamily(family)) return {};
  return Request{family,[size[0] doubleValue],[weight doubleValue]};
}
inline bool same(const Request& first, const Request& second) {
  return first.size==second.size && first.weight==second.weight && [first.family isEqual:second.family];
}
inline bool needsExMetric(id value) {
  // Zero font-relative lengths are determinate even when no metric provider
  // is available or its work allowance is exhausted.
  return UserRaycastMenuSVGStyle::exLength(value) && [value[0] doubleValue]!=0;
}
inline bool currentEx(NSDictionary *node, NSDictionary *cascaded) {
  for (NSString *key in node[@"lengths"]) for (id value in node[@"lengths"][key]) if (needsExMetric(value)) return true;
  for (NSString *key in @[@"stroke-width",@"stroke-dashoffset",@"letter-spacing"]) if (needsExMetric(cascaded[key])) return true;
  for (id value in cascaded[@"stroke-dasharray"]) if (needsExMetric(value)) return true;
  return false;
}
struct Resolver {
  // The caller supplies a metric for its first available font, including any
  // required fallback when no reliable x-height exists. This helper performs
  // no font lookup, shaping, platform-default substitution or global caching.
  Query query;
  size_t work=0;
private:
  std::optional<double> measure(const Request& font) {
    if (!font.size) return 0;
    if (!query || work>=8192) return {};
    ++work;
    auto result=query(font);
    if (!result || !UserRaycastMenuSVGGeometry::bounded(*result) || *result<0) return {};
    return result;
  }
public:
  std::optional<Context> resolve(NSDictionary *node, const Context& parent,
      UserRaycastMenuSVGPrimitives::Purpose purpose=UserRaycastMenuSVGPrimitives::Purpose::Paint) {
    using namespace UserRaycastMenuSVGStyle;
    if (work>8192 || ![node isKindOfClass:NSDictionary.class] || ![parent.style isKindOfClass:NSDictionary.class]) return {};
    auto previous=request(parent.style); if (!previous) return {};
    std::optional<double> parentEx=parent.ex;
    if (parentEx && (!UserRaycastMenuSVGGeometry::bounded(*parentEx) || *parentEx<0 || (!previous->size && *parentEx!=0))) return {};
    if (!previous->size) parentEx=0;
    NSDictionary *cascaded=cascade(node[@"style"] ?: @{},parent.style);
    if (purpose!=UserRaycastMenuSVGPrimitives::Purpose::Paint)
      cascaded=geometryContext(cascaded,purpose==UserRaycastMenuSVGPrimitives::Purpose::TextGeometry);
    // font-* relative lengths use parent metrics. Other ex lengths use the
    // newly computed family/size/weight; neither path shapes or draws text.
    if (needsExMetric(cascaded[@"font-size"]) && !parentEx) {
      parentEx=measure(*previous); if (!parentEx) return {};
    }
    auto em=fontSize(cascaded[@"font-size"],previous->size,parentEx.value_or(0)); if (!em) return {};
    NSMutableDictionary *fontStyle=cascaded.mutableCopy;
    fontStyle[@"font-size"]=@[@(*em),@"px"];
    fontStyle[@"font-weight"]=@(fontWeight(cascaded[@"font-weight"],previous->weight));
    auto current=request(fontStyle); if (!current) return {};
    std::optional<double> ex;
    if (!current->size) ex=0;
    else if (same(*previous,*current)) ex=parentEx;
    if (currentEx(node,cascaded) && !ex) {
      ex=measure(*current); if (!ex) return {};
    }
    auto style=compute(cascaded,previous->size,parentEx.value_or(0),previous->weight,ex.value_or(0));
    if (!style) return {};
    return Context{*style,ex};
  }
};
}
