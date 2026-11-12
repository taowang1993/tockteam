#pragma once
#include "user-raycast-menu-svg.h"
#include "user-raycast-menu-svg-primitives.h"
#include "user-raycast-menu-svg-paint.h"
#include "user-raycast-menu-svg-style.h"
#include "user-raycast-menu-svg-bounds.h"
#include "user-raycast-menu-svg-gradient.h"
#include "user-raycast-menu-svg-work.h"
#include "user-raycast-menu-svg-image.h"
#include "user-raycast-menu-svg-layout.h"
#include "user-raycast-menu-svg-clip.h"
#include "user-raycast-menu-svg-mask.h"
#include <functional>
#include <type_traits>

// Walk the already validated model directly. The sink is either the native
// drawing context or a data-only test observer; no second scene is serialized.
namespace UserRaycastMenuSVGWalk {
using UserRaycastMenuSVGGeometry::Matrix;
using UserRaycastMenuSVGGeometry::Box;
using UserRaycastMenuSVGLayout::Clip;
using UserRaycastMenuSVGLayout::InstanceSize;
using UserRaycastMenuSVGLayout::boundary;
using UserRaycastMenuSVGLayout::point;
inline bool shapeBounds(const UserRaycastMenuSVGPrimitives::Primitive& primitive, const Matrix& matrix,
                        bool stroke, const UserRaycastMenuSVGPaint::Stroke& metrics, bool original=true) {
  using UserRaycastMenuSVGPrimitives::Kind;
  using UserRaycastMenuSVGGeometry::bounded;
  double reach = !stroke ? 0 : metrics.width*.5*std::max(2.0, metrics.miter);
  if (!bounded(reach)) return false;
  if (stroke && metrics.centerPath && original) {
    if (!shapeBounds(primitive,matrix,false,metrics,false)) return false;
    auto center=primitive; center.path=metrics.centerPath;
    if (!shapeBounds(center,matrix,true,metrics,false)) return false;
    for (const auto& point:metrics.capDots)
      if (!UserRaycastMenuSVGLayout::point(metrics.space.output,point[0],point[1],reach)) return false;
    return true;
  }
  if (stroke && metrics.pointStroke) {
    if (!shapeBounds(primitive,matrix,false,metrics)) return false;
    for (const auto& center:metrics.capDots)
      if (!point(metrics.space.output,center[0],center[1],reach)) return false;
    return true;
  }
  const auto& v = primitive.values;
  auto check = [&](double x, double y) {
    if (!stroke || !metrics.nonScaling) return point(matrix,x,y,reach);
    const auto& host=metrics.space.path;
    double hx=host[0]*x+host[2]*y+host[4], hy=host[1]*x+host[3]*y+host[5];
    return bounded(hx) && bounded(hy) && point(metrics.space.output,hx,hy,reach);
  };
  if (primitive.kind == Kind::Rectangle) return check(v[0],v[1]) && check(v[0]+v[2],v[1]) && check(v[0],v[1]+v[3]) && check(v[0]+v[2],v[1]+v[3]);
  if (primitive.kind == Kind::Ellipse) return bounded(2*v[2]) && bounded(2*v[3]) && check(v[0]-v[2],v[1]-v[3]) && check(v[0]+v[2],v[1]-v[3]) && check(v[0]-v[2],v[1]+v[3]) && check(v[0]+v[2],v[1]+v[3]);
  if (primitive.kind == Kind::Line) {
    // Handled point lines either carry an explicit cap or select a dash gap.
    if (stroke && metrics.width && metrics.cap && v[0]==v[2] && v[1]==v[3] && !metrics.pointStroke) return false;
    return check(v[0],v[1]) && check(v[2],v[3]);
  }
  if (primitive.kind == Kind::Text) {
    if (primitive.glyphs.size()>4096) return false;
    for (const auto& glyph:primitive.glyphs) {
      if (!UserRaycastMenuSVGTextGlyph::valid(glyph)) return false;
      const auto& b=glyph.box;
      for (double x:{b.x,b.x+b.width}) for (double y:{b.y,b.y+b.height}) if (!check(x,y)) return false;
    }
  }
  if (primitive.kind == Kind::Path || primitive.kind == Kind::Text) {
    double x = 0, y = 0, startX = 0, startY = 0; bool started = false, segment = false;
    bool capped = stroke && metrics.width && metrics.cap && !metrics.pointStroke;
    for (NSArray *command in primitive.path) {
      NSUInteger kind = [command[0] unsignedIntegerValue];
      if (kind==0) {
        if (capped && started && !segment) return false;
        startX=[command[1] doubleValue]; startY=[command[2] doubleValue]; started=true; segment=false;
      }
      if (capped && (kind==1 || kind==2)) {
        bool degenerate = true;
        for (NSUInteger i=1; i<command.count; i+=2) degenerate = degenerate && [command[i] doubleValue]==x && [command[i+1] doubleValue]==y;
        if (degenerate) return false;
      }
      for (NSUInteger i=1; i<command.count; i+=2) if (!check([command[i] doubleValue],[command[i+1] doubleValue])) return false;
      if (kind==3) { if (capped && !segment) return false; x=startX; y=startY; }
      else { x=[command[command.count-2] doubleValue]; y=[command.lastObject doubleValue]; }
      if (kind==1 || kind==2) segment=true;
    }
    if (capped && started && !segment) return false;
  }
  return true;
}
inline bool paintBounds(const UserRaycastMenuSVGGradient::Paint& paint, const Matrix& matrix) {
  using namespace UserRaycastMenuSVGGradient;
  if (paint.kind==Kind::None || paint.kind==Kind::Solid) return true;
  auto mapped=UserRaycastMenuSVGGeometry::multiply(matrix,paint.matrix); if (!mapped) return false;
  const auto& v=paint.geometry;
  if (paint.kind==Kind::Linear) return mappedPoint(*mapped,v[0],v[1]) && mappedPoint(*mapped,v[2],v[3]);
  return mappedPoint(*mapped,v[0]-v[4],v[1]-v[4]) && mappedPoint(*mapped,v[0]+v[4],v[1]-v[4])
    && mappedPoint(*mapped,v[0]-v[4],v[1]+v[4]) && mappedPoint(*mapped,v[0]+v[4],v[1]+v[4]);
}
inline bool silhouetteBounds(const UserRaycastMenuSVGPrimitives::Primitive& primitive, const Matrix& matrix) {
  return shapeBounds(primitive,matrix,false,UserRaycastMenuSVGPaint::Stroke{});
}
struct Budget {
  size_t nodes=0, commands=0, offscreen=0, pixels=1024;
  bool shape(size_t count) { if (count>32768-commands) return false; commands+=count; return true; }
  bool image(size_t count) { if (count>1024*1024-pixels) return false; pixels+=count; return true; }
  bool layer() { if (offscreen>=128 || pixels>1024*1024-1024) return false; ++offscreen; pixels+=1024; return true; }
};
template<class Sink> struct Scope {
  Sink& sink; bool layer;
  ~Scope() { sink.pop(layer); }
};
struct Active {
  std::array<bool,512>& nodes; NSUInteger index;
  ~Active() { nodes[index]=false; }
};
template<class Sink> struct Walker {
  NSArray *nodes;
  Sink& sink;
  UserRaycastMenuSVGGradient::Resources& resources;
  UserRaycastMenuSVGImage::Resources& images;
  Budget& budget;
  std::array<bool,512>& active;
  Matrix rootOutput{1,0,0,1,0,0};
  using Bounds=UserRaycastMenuSVGBounds::Bounds;
  using Measure=std::function<std::optional<Bounds>()>;
  using Draw=std::function<bool(Sink&)>;
  struct Presentation {
    UserRaycastMenuSVGGradient::Paint fill,stroke;
    UserRaycastMenuSVGPaint::Stroke metrics;
  };
  struct Shape { UserRaycastMenuSVGPrimitives::Primitive primitive; Presentation presentation; };
  enum class TextStepKind { Shape, Effect, Glyph };
  struct TextStep { TextStepKind kind; size_t index; };
  struct GlyphPaint {
    UserRaycastMenuSVGTextGlyph::Glyph ink;
    UserRaycastMenuSVGGradient::Paint paint;
    double alpha;
  };
  template<class T> using GlyphSink=UserRaycastMenuSVGTextGlyph::Receiver<T>;
  struct TextGroup {
    NSUInteger node; NSDictionary *style;
    UserRaycastMenuSVGGradient::References refs;
    std::vector<TextStep> steps;
    bool visible;
  };
  struct TextPlan { std::vector<TextGroup> groups; std::vector<GlyphPaint> glyphs; Box bounds{}; };
  static_assert(std::is_nothrow_move_constructible_v<Shape>,"Plan growth must move owned paint vectors");
  std::optional<Presentation> presentation(const UserRaycastMenuSVGFont::Context& context,
      UserRaycastMenuSVGGradient::References refs,const Box& box,double width,double height,bool hasJoins=true) {
    NSDictionary *style=context.style;
    auto fill=UserRaycastMenuSVGGradient::resolve(resources,style[@"fill"],style[@"color"],[style[@"fill-opacity"] doubleValue],box,width,height,refs.fill);
    auto stroke=UserRaycastMenuSVGGradient::resolve(resources,style[@"stroke"],style[@"color"],[style[@"stroke-opacity"] doubleValue],box,width,height,refs.stroke);
    auto metrics=UserRaycastMenuSVGPaint::stroke(style,width,height,[style[@"font-size"][0] doubleValue],context.ex.value_or(0),
      hasJoins && stroke && stroke->kind!=UserRaycastMenuSVGGradient::Kind::None);
    if (!fill || !stroke || !metrics) return {};
    return Presentation{std::move(*fill),std::move(*stroke),std::move(*metrics)};
  }
  bool prepare(Shape& shape,const Matrix& matrix) {
    auto& primitive=shape.primitive; auto& metrics=shape.presentation.metrics;
    const auto& fill=shape.presentation.fill; const auto& stroke=shape.presentation.stroke;
    bool phaseResolved=false;
    auto space=UserRaycastMenuSVGStrokeSpace::resolve(matrix,rootOutput,metrics.nonScaling);
    if (!space) return false;
    metrics.space=*space;
    if (stroke.kind!=UserRaycastMenuSVGGradient::Kind::None && metrics.width && metrics.cap) {
      bool isPath=primitive.kind==UserRaycastMenuSVGPrimitives::Kind::Path;
      if (isPath && !budget.shape(primitive.path.count)) return false;
      auto parts=isPath ? UserRaycastMenuSVGWork::pathParts(primitive) : std::optional<UserRaycastMenuSVGWork::PathParts>{};
      if (isPath && !parts) return false;
      const auto& v=primitive.values;
      bool pointLine=primitive.kind==UserRaycastMenuSVGPrimitives::Kind::Line && v[0]==v[2] && v[1]==v[3];
      metrics.pointStroke=pointLine || (parts && parts->nonzero.empty());
      if (parts && !metrics.pointStroke && parts->changed) {
        if (!budget.shape(primitive.path.count+parts->nonzero.size())) return false;
        NSArray *center=UserRaycastMenuSVGWork::centerPath(primitive,*parts);
        if (!budget.shape(center.count)) return false;
        metrics.centerPath=center;
      }
      size_t count=pointLine ? 1 : parts ? parts->points.size() : 0;
      if (metrics.pointStroke && !count) {
        metrics.phase=0; phaseResolved=true;
      } else if (count) {
        if (!metrics.dashes.empty() && !budget.shape(2*metrics.dashes.size()+1)) return false;
        auto coverage=UserRaycastMenuSVGWork::pointCoverage(metrics); if (!coverage) return false;
        metrics.phase=coverage->phase; phaseResolved=true;
        if (coverage->painted) {
          if (!budget.shape((metrics.cap==1 ? 6 : 10)*count)) return false;
          if (pointLine) metrics.capDots.push_back({v[0],v[1]});
          else metrics.capDots=std::move(parts->points);
          for (auto& center:metrics.capDots) {
            auto mapped=UserRaycastMenuSVGStrokeSpace::capPoint(*space,center[0],center[1],metrics.width);
            if (!mapped) return false;
            center=*mapped;
          }
        }
      }
    }
    if (budget.nodes>8192-resources.work
      || !shapeBounds(primitive,matrix,stroke.kind!=UserRaycastMenuSVGGradient::Kind::None && (!metrics.pointStroke || !metrics.capDots.empty()),metrics)
      || !paintBounds(fill,matrix) || !paintBounds(stroke,matrix)
      || (metrics.nonScaling && !paintBounds(stroke,metrics.space.path))) return false;
    if (!metrics.pointStroke && !phaseResolved) { auto phase=UserRaycastMenuSVGWork::dashPhase(metrics); if (!phase) return false; metrics.phase=*phase; }
    if (!metrics.pointStroke && stroke.kind!=UserRaycastMenuSVGGradient::Kind::None) {
      auto center=primitive; if (metrics.centerPath) center.path=metrics.centerPath;
      auto expanded=UserRaycastMenuSVGWork::dashCommands(center,metrics,metrics.space.path);
      if (!expanded || !budget.shape(*expanded)) return false;
    }
    size_t commands=primitive.kind==UserRaycastMenuSVGPrimitives::Kind::Path ? primitive.path.count : primitive.kind==UserRaycastMenuSVGPrimitives::Kind::Rectangle ? 10 : primitive.kind==UserRaycastMenuSVGPrimitives::Kind::Ellipse ? 6 : 2;
    if (!budget.shape(commands)) return false;
    size_t strokeCommands=metrics.centerPath ? metrics.centerPath.count : commands;
    if (!metrics.pointStroke && metrics.nonScaling && metrics.width && stroke.kind!=UserRaycastMenuSVGGradient::Kind::None && !budget.shape(strokeCommands)) return false;
    return true;
  }
  bool prepareText(const UserRaycastMenuSVGPrimitives::Primitive& primitive,
      const UserRaycastMenuSVGTextOutline::Painting& painting,const Matrix& matrix,const Box& bounds,
      double width,double height,UserRaycastMenuSVGGradient::Scope *scope,std::vector<Shape>& shapes,TextPlan& plan) {
    using UserRaycastMenuSVGGradient::Kind;
    if (painting.effects.empty() || painting.effects.size()>512 || !resources.charge(painting.effects.size())) return false;
    plan.bounds=bounds;
    for (size_t i=0;i<painting.effects.size();++i) {
      const auto& effect=painting.effects[i];
      if (effect.node>=nodes.count || (i && effect.parent>=i)) return false;
      bool visible=(!i || plan.groups[effect.parent].visible) && [effect.context.style[@"opacity"] doubleValue]!=0;
      plan.groups.push_back(TextGroup{effect.node,effect.context.style,{},{},visible});
    }
    std::array<bool,512> entered{},closed{}; entered[0]=true;
    std::vector<size_t> branch{0};
    size_t current=0;
    auto select=[&](size_t target) {
      if (target>=plan.groups.size()) return false;
      if (target==current) return true;
      std::vector<size_t> path;
      for (size_t at=target;;at=painting.effects[at].parent) {
        if (!resources.charge(1)) return false;
        path.push_back(at); if (!at) break;
      }
      std::reverse(path.begin(),path.end());
      size_t shared=0;
      while (shared<branch.size() && shared<path.size() && branch[shared]==path[shared]) ++shared;
      for (size_t i=shared;i<branch.size();++i) closed[branch[i]]=true;
      for (size_t i=shared;i<path.size();++i) {
        size_t at=path[i]; auto& group=plan.groups[at];
        // A scope is atomic. Re-entering it after leaving would reorder its
        // pixels, so unsupported visual/source interleaving fails closed.
        if (closed[at] || entered[at] || !charge()) return false;
        entered[at]=true;
        if (group.visible) {
          if (!resources.charge(1)) return false;
          auto refs=resources.referencesAt(group.node,scope); if (!refs) return false;
          group.refs=*refs;
          if ([group.style[@"opacity"] doubleValue]<1 && !budget.layer()) return false;
          plan.groups[path[i-1]].steps.push_back(TextStep{TextStepKind::Effect,at});
        }
      }
      branch=std::move(path); current=target; return true;
    };
    std::array<std::optional<Presentation>,512> styles{};
    struct Group { NSRange commands; const Presentation *presentation; std::optional<size_t> glyph; };
    auto styleFor=[&](const UserRaycastMenuSVGTextOutline::Part& part) -> const Presentation * {
      if (part.node>=styles.size()) return nullptr;
      if (!styles[part.node]) {
        auto refs=resources.referencesAt(part.node,scope); if (!refs) return nullptr;
        styles[part.node]=presentation(part.context,*refs,bounds,width,height);
      }
      return styles[part.node] ? &*styles[part.node] : nullptr;
    };
    auto add=[&](NSRange commands,const UserRaycastMenuSVGGradient::Paint& fill,
        const UserRaycastMenuSVGGradient::Paint& stroke,const UserRaycastMenuSVGPaint::Stroke& metrics) {
      // Materialize only the selected pass. Reserve its vector copies before
      // allocation; cached styles and groups themselves never duplicate them.
      if (!resources.charge(1+fill.stops.size()+stroke.stops.size()+metrics.dashes.size())) return false;
      UserRaycastMenuSVGPrimitives::Primitive path; path.kind=UserRaycastMenuSVGPrimitives::Kind::Path; path.path=primitive.path;
      if (commands.location || commands.length!=primitive.path.count) {
        if (!budget.shape(commands.length)) return false;
        path.path=[primitive.path subarrayWithRange:commands];
      }
      Shape shape{path,Presentation{fill,stroke,metrics}}; if (!prepare(shape,matrix)) return false;
      plan.groups[current].steps.push_back(TextStep{TextStepKind::Shape,shapes.size()});
      shapes.push_back(std::move(shape)); return true;
    };
    auto addGlyph=[&](size_t index,const UserRaycastMenuSVGGradient::Paint& paint) {
      if (index>=primitive.glyphs.size() || !UserRaycastMenuSVGTextGlyph::valid(primitive.glyphs[index])) return false;
      const auto& glyph=primitive.glyphs[index]; const auto& box=glyph.box;
      if (!point(matrix,glyph.x,glyph.y) || !paintBounds(paint,matrix)) return false;
      for (double x:{box.x,box.x+box.width}) for (double y:{box.y,box.y+box.height}) if (!point(matrix,x,y)) return false;
      if constexpr (GlyphSink<Sink>::value) { if (!sink.glyphReady(primitive.glyphs[index])) return false; }
      else return false;
      // Native paint is deferred until the whole text plan has been admitted.
      // The fixed output surface bounds each glyph pass to at most1024pixels.
      if (!resources.charge(1+paint.stops.size()) || !budget.image(1024)) return false;
      double alpha=paint.opacity;
      if (!std::isfinite(alpha) || alpha<0 || alpha>1 || paint.kind==Kind::None) return false;
      // The foreground gradient is one fixed device-sized tile. Palette RGB
      // remains native; its opacity is the source paint opacity, not stop alpha.
      if (paint.kind!=Kind::Solid && alpha && !budget.layer()) return false;
      plan.groups[current].steps.push_back(TextStep{TextStepKind::Glyph,plan.glyphs.size()});
      plan.glyphs.push_back(GlyphPaint{primitive.glyphs[index],paint,alpha}); return true;
    };
    auto segment=[&](const UserRaycastMenuSVGTextOutline::Chunk& chunk,size_t first,size_t end) {
      std::vector<Group> fills,strokes;
      auto append=[&](std::vector<Group>& groups,const UserRaycastMenuSVGTextOutline::Part& part,const Presentation& paint,bool edge) {
        bool merge=false;
        if (!part.glyph && !groups.empty() && !groups.back().glyph) {
          const auto& prior=groups.back();
          const auto& a=edge ? prior.presentation->stroke : prior.presentation->fill;
          const auto& b=edge ? paint.stroke : paint.fill;
          if (prior.presentation!=&paint && !resources.charge(a.stops.size()+b.stops.size()
            +(edge && a.kind!=Kind::None && b.kind!=Kind::None ? prior.presentation->metrics.dashes.size()+paint.metrics.dashes.size() : 0))) return false;
          merge=prior.commands.location+prior.commands.length==part.commands.location && (prior.presentation==&paint
            || (UserRaycastMenuSVGGradient::same(a,b)
              && (!edge || paint.stroke.kind==Kind::None || UserRaycastMenuSVGPaint::sameMetrics(prior.presentation->metrics,paint.metrics))));
        }
        if (merge) groups.back().commands.length+=part.commands.length;
        else groups.push_back(Group{part.commands,&paint,part.glyph});
        return true;
      };
      for (size_t i=first;i<end;++i) {
        const auto& part=chunk.parts[i];
        if (!resources.charge(1)) return false;
        const auto *paint=styleFor(part); if (!paint) return false;
        if (!append(fills,part,*paint,false) || !append(strokes,part,*paint,true)) return false;
      }
      if (fills.size()==1 && strokes.size()==1 && !fills.front().glyph && !strokes.front().glyph) {
        const auto& fill=*fills.front().presentation; const auto& stroke=*strokes.front().presentation;
        const auto& a=chunk.parts[first].commands; const auto& b=chunk.parts[end-1].commands;
        return add(NSMakeRange(a.location,b.location+b.length-a.location),fill.fill,stroke.stroke,stroke.metrics);
      }
      // Finish every fill in this positioned chunk before any of its strokes.
      // Coalescing equal paint/metrics preserves union opacity across glyphs.
      const UserRaycastMenuSVGGradient::Paint none;
      const UserRaycastMenuSVGPaint::Stroke fillMetrics{};
      for (const auto& group:fills) if (group.presentation->fill.kind!=Kind::None) {
        if (group.glyph) { if (!addGlyph(*group.glyph,group.presentation->fill)) return false; }
        else if (!add(group.commands,group.presentation->fill,none,fillMetrics)) return false;
      }
      for (const auto& group:strokes) if (group.presentation->stroke.kind!=Kind::None && group.presentation->metrics.width) {
        if (group.glyph) { if (!addGlyph(*group.glyph,group.presentation->stroke)) return false; }
        else if (!add(group.commands,none,group.presentation->stroke,group.presentation->metrics)) return false;
      }
      return true;
    };
    for (const auto& chunk:painting.chunks) for (size_t first=0;first<chunk.parts.size();) {
      size_t end=first+1,target=chunk.parts[first].effect;
      while (end<chunk.parts.size() && chunk.parts[end].effect==target) ++end;
      if (!select(target) || (plan.groups[target].visible && !segment(chunk,first,end))) return false;
      first=end;
    }
    return true;
  }
  bool drawText(const TextPlan& plan,const std::vector<Shape>& shapes,size_t groupIndex,
      const Matrix& matrix,const Box& bounds,double width,double height,size_t depth,bool evenOdd) {
    const auto& group=plan.groups[groupIndex];
    Draw content=[&](Sink& destination) {
      Walker<Sink> child{nodes,destination,resources,images,budget,active,rootOutput};
      for (const auto& step:group.steps) {
        if (step.kind==TextStepKind::Effect) {
          if (!child.drawText(plan,shapes,step.index,matrix,bounds,width,height,depth+1,evenOdd)) return false;
        } else if (step.kind==TextStepKind::Glyph) {
          if constexpr (GlyphSink<Sink>::value) {
            const auto& glyph=plan.glyphs[step.index];
            if (!destination.glyph(glyph.ink,matrix,glyph.paint,glyph.alpha)) return false;
          } else return false;
        } else {
          const auto& shape=shapes[step.index];
          if (!destination.paint(shape.primitive,matrix,shape.presentation.fill,shape.presentation.stroke,shape.presentation.metrics,evenOdd,budget)) return false;
        }
      }
      return true;
    };
    // The ordinary Text visit already owns the root's effects and scope.
    if (!groupIndex) return content(sink);
    if (depth>64 || active[group.node]) return false;
    active[group.node]=true; Active visiting{active,group.node};
    double opacity=[group.style[@"opacity"] doubleValue];
    if (!sink.push({},opacity)) return false;
    Scope<Sink> scope{sink,opacity<1};
    // SVG text effects use the entire Text element's object bounding box,
    // even when the effected Tspan owns only some of its glyphs.
    Measure measure=[&]() -> std::optional<Bounds> { return Bounds{false,bounds}; };
    return effects(group.style,matrix,width,height,group.refs,depth,measure,content);
  }
  bool charge() {
    if (resources.work>8192 || budget.nodes>=8192-resources.work) return false;
    ++budget.nodes; return true;
  }
  bool effects(NSDictionary *style, const Matrix& matrix, double width, double height,
               UserRaycastMenuSVGGradient::References refs, size_t depth, Measure measure, Draw draw) {
    std::optional<Bounds> measured;
    auto box=[&]() -> std::optional<Bounds> {
      if (!measured) measured=measure();
      return measured;
    };
    if (![style[@"clip-path"] isEqual:@"none"]) {
      UserRaycastMenuSVGClip::Traversal<Budget> clips{resources,images,budget,silhouetteBounds,{}};
      auto reference=clips.admit(style[@"clip-path"]); if (!reference) return false;
      auto bounds=reference->object ? box() : std::optional<Bounds>{Bounds{}};
      if (!bounds || !clips.apply(*reference,bounds->box,matrix,width,height,refs.clip,sink,depth)) return false;
    }
    id value=style[@"mask"];
    if ([value isEqual:@"none"]) return draw(sink);
    NSInteger index=[value[@"ref"] integerValue];
    bool object=false;
    if (index>=0) {
      NSDictionary *mask=nodes[NSUInteger(index)];
      object=[mask[@"units"] isEqual:@"objectBoundingBox"] || [mask[@"contentUnits"] isEqual:@"objectBoundingBox"];
    }
    auto bounds=object ? box() : std::optional<Bounds>{Bounds{}};
    if (!bounds || resources.work>8192 || budget.nodes>=8192-resources.work) return false;
    auto region=UserRaycastMenuSVGMask::resolve(resources,value,bounds->box,width,height,refs.mask);
    if (!region || resources.work>8192 || budget.nodes>8192-resources.work) return false;
    using UserRaycastMenuSVGMask::Kind;
    if (region->kind==Kind::None) return draw(sink);
    if (region->kind==Kind::Empty) return sink.empty();
    if (depth>=64 || active[region->index] || !charge()) return false;
    active[region->index]=true; Active masking{active,region->index};
    // Three fixed surfaces: premultiplied mask color, monochrome coverage,
    // and the isolated target. Charge all of them before entering the sink.
    for (size_t i=0;i<3;++i) if (!budget.layer()) return false;
    auto mapped=UserRaycastMenuSVGGeometry::multiply(matrix,region->content); if (!mapped) return false;
    std::optional<Clip> area=region->area;
    if (area) {
      auto crop=UserRaycastMenuSVGGeometry::multiply(matrix,area->matrix); if (!crop) return false;
      area->matrix=*crop; if (!boundary(*area)) return false;
    }
    auto inherited=resources.referencesAt(region->index,region->scope,0,8192-budget.nodes);
    if (!inherited || budget.nodes>8192-resources.work) return false;
    return sink.masked([&](Sink& coverage) {
      Walker<Sink> child{nodes,coverage,resources,images,budget,active,rootOutput};
      if (!coverage.push(area,1)) return false;
      Scope<Sink> cropped{coverage,false};
      Measure contentBox=[&]() -> std::optional<Bounds> {
        UserRaycastMenuSVGContainer::Collector<Budget> collector{nodes,budget,resources,images,{}};
        UserRaycastMenuSVGBounds::detail::Accumulator unionBox;
        for (NSNumber *item in nodes[region->index][@"children"])
          if (!collector.visit(item.unsignedIntegerValue,region->style,Matrix{1,0,0,1,0,0},width,height,depth+2,unionBox,true,false,{},region->ex)) return {};
        return unionBox.finish();
      };
      // A mask root's own opacity does not apply. Keep its computed value as
      // the parent style, so an explicit child opacity:inherit still works.
      Draw content=[&](Sink& target) {
        Walker<Sink> painted{nodes,target,resources,images,budget,active,rootOutput};
        for (NSNumber *item in nodes[region->index][@"children"])
          if (!painted.visit(item.unsignedIntegerValue,region->style,*mapped,width,height,depth+2,false,{},region->scope,*inherited,region->ex)) return false;
        return true;
      };
      return child.effects(region->style,*mapped,width,height,*inherited,depth+1,contentBox,content);
    },draw);
  }
  bool visit(NSUInteger index, NSDictionary *parent, Matrix matrix, double width, double height, size_t depth,
             bool instanced=false, InstanceSize overrideSize={}, UserRaycastMenuSVGGradient::Scope *tree=nullptr,
             UserRaycastMenuSVGGradient::References inheritedRefs={}, std::optional<double> parentEx={}) {
    using namespace UserRaycastMenuSVGGeometry;
    NSDictionary *node = nodes[index]; NSString *kind = node[@"kind"];
    if (([kind isEqual:@"symbol"] && !instanced) || UserRaycastMenuSVG::one(kind,@[@"defs",@"title",@"desc",@"linearGradient",@"radialGradient",@"stop",@"clipPath",@"mask"])) return true;
    if (depth>64 || active[index] || !charge()) return false;
    active[index]=true; Active visiting{active,index};
    auto context=resources.fonts.resolve(node,{parent,parentEx});
    if (!context) return false;
    NSDictionary *style=context->style;
    UserRaycastMenuSVGGradient::Scope clone{index,style,tree}; clone.ex=context->ex;
    if (instanced) tree=&clone;
    auto refs=UserRaycastMenuSVGGradient::references(node[@"style"] ?: @{},inheritedRefs,tree);
    clone.refs=refs;
    double em = [style[@"font-size"][0] doubleValue], ex=context->ex.value_or(0), opacity = [style[@"opacity"] doubleValue];
    if (opacity==0) return true;
    auto layout=UserRaycastMenuSVGLayout::resolve(nodes,index,matrix,width,height,em,instanced,overrideSize,UserRaycastMenuSVGPrimitives::Purpose::Paint,ex);
    if (!layout) return false;
    if (layout->rootOutput) rootOutput=*layout->rootOutput;
    matrix=layout->matrix; auto clip=layout->clip; width=layout->width; height=layout->height;
    bool viewportNode=layout->viewportNode, instance=layout->instance;
    NSInteger target=layout->target; InstanceSize instanceSize=layout->instanceSize;
    if (layout->empty) return true;
    // Resolve vector-effect normally in each instance node. It is not
    // inherited unless the referenced shape (and intermediate nodes) asks.
    bool container=instance || viewportNode || [kind isEqual:@"g"];
    bool image=[kind isEqual:@"image"];
    std::optional<UserRaycastMenuSVGImage::Placement> picture;
    std::optional<UserRaycastMenuSVGPrimitives::Primitive> primitive;
    std::vector<Shape> shapes;
    TextPlan textPlan;
    if (image) {
      picture=images.resolve(index,width,height,em,ex); if (!picture) return false;
      if (picture->empty) return true;
      auto mapped=multiply(matrix,picture->matrix);
      if (!mapped || !boundary(Clip{picture->box,matrix})) return false;
      for (double x:{0.0,double(picture->raster->width)}) for (double y:{0.0,double(picture->raster->height)}) if (!point(*mapped,x,y)) return false;
      if (!budget.image(picture->raster->width*picture->raster->height*picture->raster->frames) || !budget.shape(6)) return false;
    } else if (!container) {
      UserRaycastMenuSVGTextOutline::Painting painting;
      primitive=resources.primitive(index,*context,width,height,UserRaycastMenuSVGPrimitives::Purpose::Paint,false,&painting); if (!primitive) return false;
      if (primitive->kind==UserRaycastMenuSVGPrimitives::Kind::Empty) return true;
      auto bounds=UserRaycastMenuSVGBounds::resolve(*primitive); if (!bounds) return false;
      if (painting.empty()) {
        auto paint=presentation(*context,refs,bounds->box,width,height,primitive->kind!=UserRaycastMenuSVGPrimitives::Kind::Line);
        if (!paint) return false;
        Shape shape{*primitive,std::move(*paint)}; if (!prepare(shape,matrix)) return false;
        shapes.push_back(std::move(shape));
      } else if (!prepareText(*primitive,painting,matrix,bounds->box,width,height,&clone,shapes,textPlan)) return false;
    }
    if (opacity<1 && !budget.layer()) return false;
    if (!sink.push(clip,opacity)) return false;
    Scope<Sink> scope{sink,opacity<1};
    Measure measure=[&]() -> std::optional<Bounds> {
      if (container) {
        UserRaycastMenuSVGContainer::Collector<Budget> collector{nodes,budget,resources,images,{}};
        return collector.content(index,style,*layout,depth,context->ex);
      }
      if (image) return Bounds{false,picture->box};
      return UserRaycastMenuSVGBounds::resolve(*primitive);
    };
    Draw content=[&](Sink& destination) {
      Walker<Sink> child{nodes,destination,resources,images,budget,active,rootOutput};
      if (instance) return child.visit(NSUInteger(target),style,matrix,width,height,depth+1,true,instanceSize,tree,refs,context->ex);
      if (container) {
        for (NSNumber *item in node[@"children"]) if (!child.visit(item.unsignedIntegerValue,style,matrix,width,height,depth+1,false,{},tree,refs,context->ex)) return false;
        return true;
      }
      if (image) return destination.image(*picture,matrix,node[@"image"][@"encoded"]);
      if (!textPlan.groups.empty()) {
        return child.drawText(textPlan,shapes,0,matrix,textPlan.bounds,width,height,depth,[style[@"fill-rule"] isEqual:@"evenodd"]);
      }
      for (const auto& shape:shapes) if (!destination.paint(shape.primitive,matrix,shape.presentation.fill,shape.presentation.stroke,shape.presentation.metrics,[style[@"fill-rule"] isEqual:@"evenodd"],budget)) return false;
      return true;
    };
    return effects(style,matrix,width,height,refs,depth,measure,content);
  }
};
template<class Sink> bool walk(const UserRaycastMenuSVG::Model& model, Sink& sink, UserRaycastMenuSVGFont::Provider provider={},UserRaycastMenuSVGTextOutline::Shaper text={}) {
  // Only models returned by the strict reader may enter this function. Both
  // production and the data-only test fixture use that same admission gate.
  UserRaycastMenuSVGGradient::Resources resources(model,provider,std::move(text));
  UserRaycastMenuSVGImage::Resources images(model);
  Budget budget; std::array<bool,512> active{};
  resources.workLimit=[&budget] { return budget.nodes<=8192 ? 8192-budget.nodes : 0; };
  Walker<Sink> walker{model.value[@"nodes"],sink,resources,images,budget,active};
  return walker.visit(0,UserRaycastMenuSVGStyle::initial(),Matrix{1,0,0,-1,0,32},32,32,0);
}
}
