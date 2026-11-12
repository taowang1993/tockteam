export const userRaycastSVGWalkNativeSource = String.raw`#include "user-raycast-menu-svg-walk.h"
#include <iostream>
#include <string>
using namespace UserRaycastMenuSVGWalk;
using UserRaycastMenuSVGGeometry::Matrix;
using UserRaycastMenuSVGPaint::Solid;
using UserRaycastMenuSVGPaint::Stroke;
using UserRaycastMenuSVGGradient::Paint;
using UserRaycastMenuSVGPrimitives::Primitive;
NSString *kindName(UserRaycastMenuSVGPrimitives::Kind kind) {
  switch (kind) {
    case UserRaycastMenuSVGPrimitives::Kind::Empty: return @"Empty";
    case UserRaycastMenuSVGPrimitives::Kind::Path: return @"Path";
    case UserRaycastMenuSVGPrimitives::Kind::Rectangle: return @"Rectangle";
    case UserRaycastMenuSVGPrimitives::Kind::Ellipse: return @"Ellipse";
    case UserRaycastMenuSVGPrimitives::Kind::Line: return @"Line";
    case UserRaycastMenuSVGPrimitives::Kind::Text: return @"Text";
  }
  return @"Unknown";
}
NSArray *matrixArray(const Matrix& matrix) {
  NSMutableArray *result = [NSMutableArray arrayWithCapacity:6];
  for (double value : matrix) [result addObject:@(value)];
  return result;
}
NSArray *valuesArray(const std::array<double, 6>& values) {
  NSMutableArray *result = [NSMutableArray arrayWithCapacity:6];
  for (double value : values) [result addObject:@(value)];
  return result;
}
NSDictionary *solidObject(const Solid& solid) {
  NSMutableArray *rgba = [NSMutableArray arrayWithCapacity:4];
  for (double value : solid.rgba) [rgba addObject:@(value)];
  return @{ @"none": @(solid.none), @"rgba": rgba };
}
NSDictionary *paintObject(const Paint& paint) {
  using UserRaycastMenuSVGGradient::Kind;
  if (paint.kind==Kind::None || paint.kind==Kind::Solid) return solidObject(paint.color);
  NSMutableArray *geometry=[NSMutableArray array], *stops=[NSMutableArray array];
  for (double v:paint.geometry) [geometry addObject:@(v)];
  for (const auto& stop:paint.stops) {
    NSMutableArray *rgba=[NSMutableArray array]; for (double v:stop.rgba) [rgba addObject:@(v)];
    [stops addObject:@{@"offset":@(stop.offset),@"rgba":rgba}];
  }
  return @{@"kind":paint.kind==Kind::Linear ? @"Linear" : @"Radial",@"matrix":matrixArray(paint.matrix),@"geometry":geometry,@"stops":stops};
}
struct ClipControls {
  NSInteger failIntersect=-1,failPush=-1,failShape=-1;
  NSUInteger intersects=0,pushes=0,shapes=0;
};
struct ClipObserver {
  NSMutableArray *events;
  size_t level=0;
  ClipControls *control;
  bool push(const std::optional<Clip>&, double) {
    if (NSInteger(control->pushes++)==control->failPush) return false;
    [events addObject:@{@"op":@"save",@"level":@(level)}]; return true;
  }
  void pop(bool) { [events addObject:@{@"op":@"restore",@"level":@(level)}]; }
  bool empty() { [events addObject:@{@"op":@"empty",@"level":@(level)}]; return true; }
  bool silhouette(const Primitive& primitive, const Matrix& matrix, bool evenodd) {
    [events addObject:@{@"op":@"shape",@"level":@(level),@"kind":kindName(primitive.kind),
      @"values":valuesArray(primitive.values),@"matrix":matrixArray(matrix),@"evenodd":@(evenodd)}];
    return NSInteger(control->shapes++)!=control->failShape;
  }
  template<class Draw> bool intersect(Draw draw) {
    if (NSInteger(control->intersects++)==control->failIntersect) return false;
    [events addObject:@{@"op":@"begin",@"level":@(level)}];
    ClipObserver child{events,level+1,control}; bool ok=draw(child);
    [events addObject:@{@"op":@"end",@"level":@(level)}]; return ok;
  }
};
struct Observer {
  NSInteger failPush = -1; bool failPaint = false, failImage = false, failMaskPaint=false, failTargetPaint=false, failComposite=false; NSUInteger attempts = 0;
  bool metricEnabled=false, failMetric=false, ignoreReservationFailure=false, retainReservation=false, probeReservation=false, probePreviousReservation=false;
  double metricFactor=.25; std::optional<double> metricValue;
  NSArray *reservationCounts=@[];
  NSMutableArray *fontRequests=[NSMutableArray array];
  NSMutableArray *reservationResults=[NSMutableArray array], *reservationAfter=[NSMutableArray array], *reservationPrevious=[NSMutableArray array];
  std::vector<UserRaycastMenuSVGFont::Reserve> retainedReservations;
  NSMutableArray *pushes = [NSMutableArray array];
  NSMutableArray *pops = [NSMutableArray array];
  NSMutableArray *paints = [NSMutableArray array];
  NSMutableArray *images = [NSMutableArray array];
  NSMutableArray *clips = [NSMutableArray array];
  NSMutableSet *sources = [NSMutableSet set];
  ClipControls control;
  NSMutableArray *events=[NSMutableArray array];
  NSMutableArray *timeline=[NSMutableArray array];
  NSString *role=@"root";
  UserRaycastMenuSVGFont::Provider metricProvider() {
    if (!metricEnabled) return {};
    return [this](const UserRaycastMenuSVGFont::Request& request, const UserRaycastMenuSVGFont::Reserve& reserve) -> std::optional<double> {
      NSMutableArray *family=[NSMutableArray arrayWithCapacity:request.family.count];
      for (id name in request.family) [family addObject:name];
      [fontRequests addObject:@{@"family":family,@"size":@(request.size),@"weight":@(request.weight)}];
      if (probePreviousReservation && !retainedReservations.empty()) {
        auto& previous=retainedReservations.back();
        [reservationPrevious addObject:@(previous(0))];
        [reservationPrevious addObject:@(previous(1))];
      }
      if (retainReservation) retainedReservations.push_back(reserve);
      for (NSNumber *count in reservationCounts) {
        bool accepted=reserve([count unsignedLongLongValue]);
        [reservationResults addObject:@(accepted)];
        if (!accepted && !ignoreReservationFailure) return {};
      }
      if (failMetric) return {};
      return metricValue.value_or(request.size*metricFactor);
    };
  }
  void probeRetainedReservation() {
    if (!probeReservation) return;
    for (auto& retained:retainedReservations) {
      [reservationAfter addObject:@(retained(0))];
      [reservationAfter addObject:@(retained(1))];
    }
  }
  template<class Mask, class Target> bool masked(Mask mask, Target target) {
    [events addObject:@{@"op":@"mask-begin",@"role":role}];
    NSString *parentRole=role; role=[parentRole stringByAppendingString:@"/mask"];
    [timeline addObject:@{@"op":@"mask-begin",@"role":parentRole}];
    bool ok=mask(*this); role=parentRole;
    [events addObject:@{@"op":@"mask-end",@"role":role}]; [timeline addObject:@{@"op":@"mask-end",@"role":role,@"ok":@(ok)}]; if (!ok) return false;
    [events addObject:@{@"op":@"target-begin",@"role":role}];
    [timeline addObject:@{@"op":@"target-begin",@"role":role}]; role=[parentRole stringByAppendingString:@"/target"];
    ok=target(*this); role=parentRole;
    [events addObject:@{@"op":@"target-end",@"role":role}]; [timeline addObject:@{@"op":@"target-end",@"role":role,@"ok":@(ok)}]; if (!ok) return false;
    ok=!failComposite; [events addObject:@{@"op":@"composite",@"role":role}];
    [timeline addObject:@{@"op":@"composite",@"role":role,@"ok":@(ok)}]; return ok;
  }
  bool push(const std::optional<Clip>& clip, double opacity) {
    if (NSInteger(attempts++)==failPush) return false;
    id box = NSNull.null, matrix = NSNull.null;
    if (clip) {
      box = @{ @"x": @(clip->box.x), @"y": @(clip->box.y), @"width": @(clip->box.width), @"height": @(clip->box.height) };
      matrix = matrixArray(clip->matrix);
    }
    [pushes addObject:@{ @"clip": box, @"matrix": matrix, @"opacity": @(opacity) }];
    [timeline addObject:@{@"op":@"push",@"role":role,@"index":@(pushes.count-1)}];
    return true;
  }
  void pop(bool layer) { [pops addObject:@(layer)]; [timeline addObject:@{@"op":@"pop",@"role":role,@"index":@(pops.count-1),@"layer":@(layer)}]; }
  bool empty() { [clips addObject:@{@"op":@"empty",@"level":@0}]; [timeline addObject:@{@"op":@"empty",@"role":role}]; return true; }
  template<class Draw> bool intersect(Draw draw) {
    if (NSInteger(control.intersects++)==control.failIntersect) return false;
    [clips addObject:@{@"op":@"begin",@"level":@0}];
    [timeline addObject:@{@"op":@"clip-begin",@"role":role}];
    ClipObserver child{clips,1,&control}; bool ok=draw(child);
    [clips addObject:@{@"op":@"end",@"level":@0}];
    [timeline addObject:@{@"op":@"clip-end",@"role":role}]; return ok;
  }
  bool image(const UserRaycastMenuSVGImage::Placement& placement, const Matrix& matrix, NSString *) {
    const auto& b=placement.box; const auto& r=*placement.raster;
    [sources addObject:[NSValue valueWithPointer:placement.raster.get()]];
    [images addObject:@{@"box":@[@(b.x),@(b.y),@(b.width),@(b.height)],@"mapping":matrixArray(placement.matrix),
      @"matrix":matrixArray(matrix),@"width":@(r.width),@"height":@(r.height),@"frames":@(r.frames),
      @"bytes":@(r.bytes.size()),@"orientation":@(placement.orientation)}];
    [timeline addObject:@{@"op":@"image",@"role":role,@"index":@(images.count-1)}];
    return !failPaint && !failImage && !( [role hasSuffix:@"/mask"] ? failMaskPaint : [role hasSuffix:@"/target"] ? failTargetPaint : NO );
  }
  bool paint(const Primitive& primitive, const Matrix& matrix, const Paint& fill, const Paint& stroke,
             const Stroke& metrics, bool evenodd, UserRaycastMenuSVGWalk::Budget&) {
    NSMutableArray *dashes = [NSMutableArray arrayWithCapacity:metrics.dashes.size()];
    for (double value : metrics.dashes) [dashes addObject:@(value)];
    [events addObject:@{@"op":@"paint",@"role":role,@"index":@(paints.count)}];
    [timeline addObject:@{@"op":@"paint",@"role":role,@"index":@(paints.count)}];
    NSMutableDictionary *painted=[@{
      @"kind": kindName(primitive.kind), @"values": valuesArray(primitive.values), @"matrix": matrixArray(matrix),
      @"fill": paintObject(fill), @"stroke": paintObject(stroke), @"strokeWidth": @(metrics.width),
      @"dashes": dashes, @"evenodd": @(evenodd)
    } mutableCopy];
    NSMutableArray *capDots=[NSMutableArray arrayWithCapacity:metrics.capDots.size()];
    for (const auto& center:metrics.capDots)
      [capDots addObject:@[@(center[0]-metrics.width/2),@(center[1]-metrics.width/2),@(metrics.width),@(metrics.width)]];
    if (capDots.count) painted[@"capDots"]=capDots;
    if (metrics.join>=3) painted[@"join"]=@(metrics.join);
    if (metrics.centerPath) { painted[@"strokeInput"]=metrics.centerPath; painted[@"sourcePath"]=primitive.path; }
    if (metrics.nonScaling || metrics.pointStroke || metrics.centerPath) {
      [painted addEntriesFromDictionary:@{@"nonScaling":@(metrics.nonScaling),@"strokePath":matrixArray(metrics.space.path),
        @"strokeOutput":matrixArray(metrics.space.output),@"dashPhase":@(metrics.phase),@"cap":@(metrics.cap),@"pointStroke":@(metrics.pointStroke)}];
    }
    [paints addObject:painted];
    return !failPaint && !( [role hasSuffix:@"/mask"] ? failMaskPaint : [role hasSuffix:@"/target"] ? failTargetPaint : NO );
  }
};
int main() {
  std::string line;
  while (std::getline(std::cin, line)) { @autoreleasepool {
    NSData *input = [NSData dataWithBytes:line.data() length:line.size()];
    NSDictionary *row = [NSJSONSerialization JSONObjectWithData:input options:0 error:nil];
    NSData *modelData = [NSJSONSerialization dataWithJSONObject:row[@"model"] options:0 error:nil];
    auto model = UserRaycastMenuSVG::read(modelData);
    if (!model) { std::cout << "{\"read\":false}\n"; continue; }
    Observer observer;
    if (row[@"failPush"]) observer.failPush=[row[@"failPush"] integerValue];
    observer.failPaint=[row[@"failPaint"] boolValue];
    observer.failImage=[row[@"failImage"] boolValue];
    observer.failMaskPaint=[row[@"failMaskPaint"] boolValue];
    observer.failTargetPaint=[row[@"failTargetPaint"] boolValue];
    observer.failComposite=[row[@"failComposite"] boolValue];
    if (row[@"metric"]) {
      NSDictionary *metric=row[@"metric"]; observer.metricEnabled=true;
      if (metric[@"factor"]) observer.metricFactor=[metric[@"factor"] doubleValue];
      if (metric[@"value"]) observer.metricValue=[metric[@"value"] doubleValue];
      observer.failMetric=[metric[@"fail"] boolValue];
      observer.reservationCounts=metric[@"reservations"] ?: @[];
      observer.ignoreReservationFailure=[metric[@"ignoreReservationFailure"] boolValue];
      observer.retainReservation=[metric[@"retainReservation"] boolValue];
      observer.probeReservation=[metric[@"probeReservation"] boolValue];
      observer.probePreviousReservation=[metric[@"probePreviousReservation"] boolValue];
    }
    for (NSString *key in @[@"failClip",@"failMaskPush",@"failMaskShape"]) if (row[key]) {
      NSInteger failure=[row[key] integerValue];
      if ([key isEqual:@"failClip"]) observer.control.failIntersect=failure;
      else if ([key isEqual:@"failMaskPush"]) observer.control.failPush=failure;
      else observer.control.failShape=failure;
    }
    bool walked; id budgetData=NSNull.null;
    if (row[@"budget"]) {
      NSDictionary *seed=row[@"budget"];
      UserRaycastMenuSVGGradient::Resources resources(*model,observer.metricProvider());
      UserRaycastMenuSVGImage::Resources images(*model);
      if (seed[@"resourceWork"]) resources.work=[seed[@"resourceWork"] unsignedIntegerValue];
      if (seed[@"styles"]) resources.styles=[seed[@"styles"] unsignedIntegerValue];
      Budget budget;
      resources.workLimit=[&budget] { return budget.nodes<=8192 ? 8192-budget.nodes : 0; };
      std::array<bool,512> active{};
      Walker<Observer> walker{model->value[@"nodes"],observer,resources,images,budget,active};
      if (seed[@"nodes"]) walker.budget.nodes=[seed[@"nodes"] unsignedIntegerValue];
      if (seed[@"commands"]) walker.budget.commands=[seed[@"commands"] unsignedIntegerValue];
      if (seed[@"offscreen"]) walker.budget.offscreen=[seed[@"offscreen"] unsignedIntegerValue];
      if (seed[@"pixels"]) walker.budget.pixels=[seed[@"pixels"] unsignedIntegerValue];
      if (seed[@"fontWork"]) resources.fonts.work=[seed[@"fontWork"] unsignedIntegerValue];
      walked=walker.visit(0,UserRaycastMenuSVGStyle::initial(),Matrix{1,0,0,-1,0,32},32,32,[seed[@"depth"] unsignedIntegerValue]);
      if ([row[@"probeWhileAlive"] boolValue]) observer.probeRetainedReservation();
      NSMutableDictionary *budgetResult=[@{@"nodes":@(walker.budget.nodes),@"commands":@(walker.budget.commands),@"offscreen":@(walker.budget.offscreen),
        @"pixels":@(walker.budget.pixels),@"resourceWork":@(resources.work)} mutableCopy];
      if (observer.metricEnabled || seed[@"fontWork"]) budgetResult[@"fontWork"]=@(resources.fonts.work);
      budgetData=budgetResult;
    } else walked=walk(*model,observer,observer.metricProvider());
    if (![row[@"probeWhileAlive"] boolValue]) observer.probeRetainedReservation();
    NSMutableDictionary *result = [@{
      @"read": @YES, @"walked": @(walked), @"pushes": observer.pushes,
      @"events":observer.events, @"timeline":observer.timeline, @"pops": observer.pops, @"paints": observer.paints, @"images": observer.images, @"clips":observer.clips, @"sourceCount":@(observer.sources.count),
      @"balanced": @(observer.pushes.count == observer.pops.count),@"budget":budgetData
    } mutableCopy];
    if (observer.metricEnabled) result[@"fontRequests"]=observer.fontRequests;
    if (observer.metricEnabled && (observer.reservationCounts.count || observer.retainReservation || observer.probeReservation)) {
      result[@"reservationResults"]=observer.reservationResults;
      if (observer.probeReservation) result[@"reservationAfter"]=observer.reservationAfter;
      if (observer.probePreviousReservation) result[@"reservationPrevious"]=observer.reservationPrevious;
    }
    NSData *output = [NSJSONSerialization dataWithJSONObject:result options:0 error:nil];
    if (!output) { std::cout << "null\n"; continue; }
    std::cout.write(static_cast<const char *>(output.bytes), output.length); std::cout << '\n';
  }}
  return 0;
}`
