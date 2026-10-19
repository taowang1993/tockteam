#pragma once
#include "user-raycast-menu-svg.h"
#include "user-raycast-menu-svg-primitives.h"
#include <memory>

namespace UserRaycastMenuSVGImage {
using UserRaycastMenuSVGGeometry::Matrix;
using UserRaycastMenuSVGGeometry::Box;
struct Placement {
  bool empty=true;
  std::shared_ptr<const UserRaycastMenuRaster::Image> raster;
  unsigned orientation=1;
  Box box{};
  Matrix matrix{1,0,0,1,0,0};
};
inline std::optional<Box> positioningBox(NSDictionary *node, double viewportWidth, double viewportHeight, double em, double ex,
                                         std::optional<std::array<double,2>> natural={}) {
  using namespace UserRaycastMenuSVGGeometry;
  using UserRaycastMenuSVGPrimitives::detail::axisLength;
  if (![node[@"kind"] isEqual:@"image"] || !UserRaycastMenuSVGPrimitives::detail::finiteViewport(viewportWidth,viewportHeight)
    || !bounded(em) || !bounded(ex) || em<0 || ex<0) return {};
  if (natural && (!bounded((*natural)[0]) || !bounded((*natural)[1]) || (*natural)[0]<=0 || (*natural)[1]<=0)) return {};
  double x=0,y=0,w=natural ? (*natural)[0] : 0,h=natural ? (*natural)[1] : 0;
  bool hasWidth=false,hasHeight=false,unused=false;
  if (!axisLength(node,@"x",viewportWidth,em,ex,0,x,unused)
    || !axisLength(node,@"y",viewportHeight,em,ex,0,y,unused)
    || !axisLength(node,@"width",viewportWidth,em,ex,w,w,hasWidth,true)
    || !axisLength(node,@"height",viewportHeight,em,ex,h,h,hasHeight,true)) return {};
  // Without a referenced image, automatic sizing has no established basis.
  if (!natural && (!hasWidth || !hasHeight)) return {};
  if (natural && hasWidth && !hasHeight) h=w*(*natural)[1]/(*natural)[0];
  else if (natural && hasHeight && !hasWidth) w=h*(*natural)[0]/(*natural)[1];
  if (!bounded(w) || !bounded(h) || !bounded(x+w) || !bounded(y+h)) return {};
  return Box{x,y,w,h};
}
inline std::optional<UserRaycastMenuRaster::Transform> orientation(NSDictionary *node,
    const std::shared_ptr<const UserRaycastMenuRaster::Image>& raster) {
  if (!raster || !UserRaycastMenuSVG::integer(node[@"image"][@"orientation"],1,8)
    || !raster->frames || raster->width*raster->height*raster->frames>1024*1024) return {};
  return UserRaycastMenuRaster::orientationTransform(raster->width,raster->height,[node[@"image"][@"orientation"] unsignedIntValue],4096);
}
inline std::optional<Placement> layout(NSDictionary *node, double viewportWidth, double viewportHeight, double em, double ex,
                                      const std::shared_ptr<const UserRaycastMenuRaster::Image>& raster) {
  using namespace UserRaycastMenuSVGGeometry;
  if (![node[@"kind"] isEqual:@"image"] || !UserRaycastMenuSVGPrimitives::detail::finiteViewport(viewportWidth,viewportHeight)
    || !bounded(em) || !bounded(ex) || em<0 || ex<0) return {};
  if (!node[@"image"]) return Placement{};
  auto oriented=orientation(node,raster); if (!oriented) return {};
  auto box=positioningBox(node,viewportWidth,viewportHeight,em,ex,std::array<double,2>{double(oriented->width),double(oriented->height)});
  if (!box) return {};
  const auto [x,y,w,h]=*box;
  if (!w || !h) return Placement{};
  NSArray *aspect=node[@"aspect"];
  double sx=w/double(oriented->width),sy=h/double(oriented->height),dx=0,dy=0;
  unsigned fit=[aspect[2] unsignedIntValue];
  if (fit!=2) {
    sx=sy=fit==1 ? std::max(sx,sy) : std::min(sx,sy);
    dx=(w-sx*double(oriented->width))*[aspect[0] doubleValue];
    dy=(h-sy*double(oriented->height))*[aspect[1] doubleValue];
  }
  // Native raster drawing has y-up source coordinates. Apply its orientation,
  // turn the oriented result into SVG y-down coordinates, then fit/position it.
  Matrix orientationMatrix{oriented->a,oriented->b,oriented->c,oriented->d,oriented->tx,oriented->ty};
  auto flipped=multiply(Matrix{1,0,0,-1,0,double(oriented->height)},orientationMatrix);
  auto matrix=flipped ? multiply(Matrix{sx,0,0,sy,x+dx,y+dy},*flipped) : std::nullopt;
  if (!matrix) return {};
  for (double px:{0.0,double(raster->width)}) for (double py:{0.0,double(raster->height)}) {
    if (!bounded((*matrix)[0]*px+(*matrix)[2]*py+(*matrix)[4])
      || !bounded((*matrix)[1]*px+(*matrix)[3]*py+(*matrix)[5])) return {};
  }
  Placement result; result.empty=false; result.raster=raster;
  result.orientation=[node[@"image"][@"orientation"] unsignedIntValue]; result.box=*box; result.matrix=*matrix; return result;
}
struct Resources {
  NSArray *nodes;
  std::array<bool,512> seen{};
  std::array<std::shared_ptr<const UserRaycastMenuRaster::Image>,512> rasters{};
  size_t reads=0;
  explicit Resources(const UserRaycastMenuSVG::Model& model): nodes(model.value[@"nodes"]) {}
  bool load(NSUInteger index) {
    if (index>=nodes.count) return false;
    NSDictionary *node=nodes[index];
    if (node[@"image"] && !seen[index]) {
      // Each original source node is admitted once after the strict model
      // reader. Copies share immutable canonical bytes; only layout repeats.
      seen[index]=true; ++reads;
      auto raster=UserRaycastMenuSVG::raster(node[@"image"][@"encoded"]);
      if (raster) rasters[index]=std::make_shared<const UserRaycastMenuRaster::Image>(std::move(*raster));
    }
    return !node[@"image"] || bool(rasters[index]);
  }
  std::optional<Placement> resolve(NSUInteger index, double width, double height, double em, double ex) {
    return load(index) ? layout(nodes[index],width,height,em,ex,rasters[index]) : std::nullopt;
  }
  std::optional<Box> geometry(NSUInteger index, double width, double height, double em, double ex) {
    if (!load(index)) return {};
    NSDictionary *node=nodes[index];
    if (!node[@"image"]) return positioningBox(node,width,height,em,ex);
    auto oriented=orientation(node,rasters[index]); if (!oriented) return {};
    return positioningBox(node,width,height,em,ex,std::array<double,2>{double(oriented->width),double(oriented->height)});
  }
};
}
