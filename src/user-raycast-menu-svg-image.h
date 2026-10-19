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
inline std::optional<Placement> layout(NSDictionary *node, double viewportWidth, double viewportHeight, double em, double ex,
                                      const std::shared_ptr<const UserRaycastMenuRaster::Image>& raster) {
  using namespace UserRaycastMenuSVGGeometry;
  using UserRaycastMenuSVGPrimitives::detail::axisLength;
  if (![node[@"kind"] isEqual:@"image"] || !UserRaycastMenuSVGPrimitives::detail::finiteViewport(viewportWidth,viewportHeight)
    || !bounded(em) || !bounded(ex) || em<0 || ex<0) return {};
  if (!node[@"image"]) return Placement{};
  if (!raster || !UserRaycastMenuSVG::integer(node[@"image"][@"orientation"],1,8)
    || !raster->frames || raster->width*raster->height*raster->frames>1024*1024) return {};
  unsigned orientation=[node[@"image"][@"orientation"] unsignedIntValue];
  auto oriented=UserRaycastMenuRaster::orientationTransform(raster->width,raster->height,orientation,4096);
  if (!oriented) return {};
  double x=0,y=0,w=double(oriented->width),h=double(oriented->height);
  bool hasWidth=false,hasHeight=false,unused=false;
  if (!axisLength(node,@"x",viewportWidth,em,ex,0,x,unused)
    || !axisLength(node,@"y",viewportHeight,em,ex,0,y,unused)
    || !axisLength(node,@"width",viewportWidth,em,ex,w,w,hasWidth,true)
    || !axisLength(node,@"height",viewportHeight,em,ex,h,h,hasHeight,true)) return {};
  // SVG2 auto sizing uses intrinsic dimensions/ratio before aspect fitting.
  if (hasWidth && !hasHeight) h=w*double(oriented->height)/double(oriented->width);
  else if (hasHeight && !hasWidth) w=h*double(oriented->width)/double(oriented->height);
  if (!bounded(w) || !bounded(h) || !bounded(x+w) || !bounded(y+h)) return {};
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
  result.orientation=orientation; result.box=Box{x,y,w,h}; result.matrix=*matrix; return result;
}
struct Resources {
  NSArray *nodes;
  std::array<bool,512> seen{};
  std::array<std::shared_ptr<const UserRaycastMenuRaster::Image>,512> rasters{};
  size_t reads=0;
  explicit Resources(const UserRaycastMenuSVG::Model& model): nodes(model.value[@"nodes"]) {}
  std::optional<Placement> resolve(NSUInteger index, double width, double height, double em, double ex) {
    if (index>=nodes.count) return {};
    NSDictionary *node=nodes[index];
    if (node[@"image"] && !seen[index]) {
      // Each original source node is admitted once after the strict model
      // reader. Copies share immutable canonical bytes; only layout repeats.
      seen[index]=true; ++reads;
      auto raster=UserRaycastMenuSVG::raster(node[@"image"][@"encoded"]);
      if (raster) rasters[index]=std::make_shared<const UserRaycastMenuRaster::Image>(std::move(*raster));
    }
    return layout(node,width,height,em,ex,rasters[index]);
  }
};
}
