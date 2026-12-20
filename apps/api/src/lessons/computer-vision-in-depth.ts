import type { TopicLesson } from "../topicLessons.js";

/**
 * Computer Vision in Depth — 8 authored chapters.
 * Object Detection (YOLO), Semantic Segmentation, Vision Transformers,
 * Diffusion Models in Practice, Video Understanding, Multi-Object Tracking,
 * OCR & Document AI, and Vision-Language Models (CLIP / Grounding / VLMs).
 */
export const computerVisionInDepth: Record<string, TopicLesson> = {
  "ai-ml-computer-vision-in-depth-object-detection-with-yolo": {
    intro: `Image classification asks "Is there a car in this photo?" **Object detection** solves the far harder real-world problem: "Where is EVERY car, pedestrian, and traffic light, and what is each exact bounding box?" Modern **YOLO (You Only Look Once)** and **RT-DETR** detectors predict every box and class in a **single forward pass at 60–200 FPS**—powering robotics, factory QA, and autonomous perception.

| Detector family | Mechanism | Speed | Key evolution |
|---|---|---|---|
| Two-Stage (Faster R-CNN) | Region Proposal Net $\\to$ RoI Align $\\to$ Classify | ~15–30 FPS | High precision, slower pipeline |
| One-Stage Anchor-Free (YOLOv8–v11) | Dense multi-scale grid (FPN/PAN) $\\to$ box + class | **100+ FPS** | Decoupled heads, DFL box loss, no brittle anchor tuning |
| End-to-End Transformer (RT-DETR / YOLOv10) | Hungarian bipartite matching | **80–150 FPS** | **NMS-free!** Zero hand-tuned NMS threshold |`,
    prereq: `CNNs, feature pyramids, and precision-recall curves.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| IoU (Intersection over Union) | Compute $\\frac{\\text{Area}(A \\cap B)}{\\text{Area}(A \\cup B)}$ | $\\text{IoU} \\ge 0.50$ is standard match; COCO averages 0.50:0.95 |
| NMS (Non-Max Suppression) | Keep highest-score box, delete overlapping duplicates | Needed for dense grids; eliminated by Hungarian matching |`,
    foundations: `### Multi-Scale Feature Pyramids (Why Small Objects Are Hard)

A standard CNN downsamples an image by 32x—so a tiny 16×16 pixel pedestrian shrinks to less than 1 feature cell and vanishes! YOLO attaches a **Feature Pyramid + Path Aggregation Network (FPN/PAN)** predicting simultaneously at three strides: **P3 (stride 8)** for tiny objects, **P4 (stride 16)** for medium objects, and **P5 (stride 32)** for large objects.

### Understanding mAP@0.5 vs mAP@0.5:0.95

- **mAP@0.5**: Counts a predicted box as correct if $\\text{IoU} \\ge 0.50$ (generous—sloppy boxes still pass!).
- **mAP@0.5:0.95 (COCO standard)**: Averages mAP across 10 strict IoU thresholds ($0.50, 0.55, \\dots, 0.95$)—demanding razor-sharp bounding boxes!`,
    concepts: [
      {
        title: "IoU, Non-Max Suppression (NMS), and crowded-scene failure modes",
        body: `Dense detectors fire 5–10 slightly shifted boxes around the same person. **NMS** picks the highest-confidence box and suppresses every neighbor with $\\text{IoU} > \\tau_{\\text{nms}}$ (e.g., 0.45). Watch the classic trade-off: set $\\tau_{\\text{nms}}$ too low and two overlapping people in a crowd get merged into one; set it too high and duplicate ghost boxes survive!

\`\`\`widget
{"kind":"convvision","preset":"yolo"}
\`\`\`

**Predict → Test → Explain.** Switch to the **YOLO IoU & NMS** tab in the vision lab and drag the NMS threshold slider from \`0.20\` to \`0.80\`: watch duplicate boxes disappear, then see how an overly aggressive threshold accidentally deletes a real overlapping neighbor!

> **Common traps.** Training on 640×640 images when detecting tiny 15-pixel defects on a 4K factory camera! Downscaling 4K $\\to$ 640 blurs defects to 2 pixels. Use **SAHI (Slicing Aided Hyper Inference)**—run YOLO over overlapping high-res tiles and merge boxes!`,
      },
      {
        title: "Modern box losses: CIoU and Distribution Focal Loss (DFL)",
        body: `L1/L2 regression treats box coordinates independently and ignores box aspect ratio. **CIoU (Complete IoU)** directly optimizes overlap, center distance, and aspect ratio, while **DFL** predicts a discrete probability distribution over edge offsets for sub-pixel accuracy.`,
      },
      {
        title: "End-to-end NMS-free detectors (DETR / RT-DETR / YOLOv10)",
        body: `By using **Hungarian one-to-one bipartite matching** during training (penalizing duplicate predictions on the same object directly in the loss), modern RT-DETR and YOLOv10 models eliminate NMS completely—giving deterministic latency even in ultra-crowded scenes.`,
      },
    ],
    worked: [
      {
        title: "Computing exact IoU between a predicted box and ground truth",
        body: `**Boxes \`[x1, y1, x2, y2]\`:** Ground truth $G = [10, 10, 50, 50]$ (area **40 × 40 = 1600**), Prediction $P = [20, 20, 60, 60]$ (area 1600).
- Intersection box: $[\\max(10,20), \\max(10,20), \\min(50,60), \\min(50,60)] = [20, 20, 50, 50]$.
- Intersection area: **30 × 30 = 900**.
- Union area: **1600 + 1600 − 900 = 2300**.
- $\\text{IoU} = 900 / 2300 = \\mathbf{0.391}$ $\\implies$ **False Positive** under mAP@0.5!`,
      },
      {
        title: 'Tracing why tiny 12-pixel defects vanish on 4K imagery and fixing with SAHI',
        body: `**Problem.** A 4K factory camera (\`3840×2160\`) captures 12-pixel surface scratches. Resizing the full frame to YOLO's \`640×640\` input shrinks each scratch by $\\!6\\times$ down to **2×2 pixels** — smaller than a single stride-8 feature-map cell! Recall collapses to 18%.

**Fix (SAHI — Slicing Aided Hyper Inference):** Slice the 4K image into overlapping \`640×640\` tiles (20% overlap), run batched YOLO inference on all tiles at native resolution, map tile boxes back to global coordinates, and fuse boundary duplicates with **Weighted Boxes Fusion (WBF)** $\\implies$ recall jumps from 18% to **91%**!`,
      },
    ],
    exam: [
      {
        question: "Why does YOLO run detection heads at three different feature-map strides (P3/8, P4/16, P5/32)?",
        answer: "High-resolution P3 maps preserve spatial detail needed to detect small objects, while deeper P5 maps have large receptive fields and strong semantics needed to detect large objects.",
      },
      {
        question: "Why does standard NMS fail in densely crowded scenes (like packed pedestrians or retail shelves)?",
        answer: "Because genuinely distinct adjacent objects have high bounding-box IoU overlap; standard NMS mistakenly suppresses the lower-confidence neighbor as a duplicate.",
      },
      {
        question: 'Why does COCO mAP average AP across IoU thresholds from 0.50 to 0.95 (step 0.05) rather than reporting mAP@0.50 alone?',
        answer: 'mAP@0.50 gives full credit to sloppy bounding boxes that overlap only half the object — dangerous for robotics grasping or autonomous lane planning. Averaging up to IoU 0.95 heavily rewards tight, pixel-accurate localization.',
      },
    ],
    cheat: [
      "YOLO detects across 3 pyramid scales (P3 small, P4 medium, P5 large) in one pass.",
      "Use COCO mAP@0.5:0.95 for tight localization; mAP@0.5 hides sloppy boxes.",
      "For tiny objects in 4K images, slice with SAHI instead of blindly resizing to 640x640.",
      "NMS-free detectors (RT-DETR / YOLOv10) use one-to-one matching for deterministic crowded-scene speed.",

      'Trap to avoid — Training on 640×640 images when detecting tiny 15-pixel defects on a 4K factory camera!',

      'High-resolution P3 maps preserve spatial detail needed to detect small objects, while deeper P5 maps have large receptive fields and strong semantics needed to.',
    ],
    recap: `Real-time object detection pairs multi-scale feature pyramids with IoU-aware box losses—and production accuracy hinges on matching image resolution (or SAHI tiling) to object scale and choosing NMS-free or cleanly tuned NMS post-processing.`,
    code: {
      title: "Exact IoU and greedy Non-Max Suppression (NMS) in pure Python",
      language: "python",
      code: `def iou(a, b) -> float:
    ix1, iy1 = max(a[0], b[0]), max(a[1], b[1])
    ix2, iy2 = min(a[2], b[2]), min(a[3], b[3])
    inter = max(0, ix2 - ix1) * max(0, iy2 - iy1)
    area_a = (a[2] - a[0]) * (a[3] - a[1])
    area_b = (b[2] - b[0]) * (b[3] - b[1])
    return inter / max(1e-9, area_a + area_b - inter)

def nms(boxes: list[tuple[list[float], float]], iou_thr: float = 0.5):
    order = sorted(boxes, key=lambda x: x[1], reverse=True)
    kept = []
    while order:
        best = order.pop(0)
        kept.append(best)
        order = [b for b in order if iou(best[0], b[0]) < iou_thr]
    return kept

dets = [([10, 10, 50, 50], 0.95), ([12, 12, 52, 52], 0.80), ([80, 80, 120, 120], 0.88)]
print("Kept after NMS:", nms(dets, iou_thr=0.5))`,
      explanation: "Implements exact bounding-box IoU and greedy NMS suppression from scratch.",
    },
    diagram: {
      title: "Object Detection With YOLO — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Img["Input Image"] --> Back["Backbone (CSP / ViT)"]
  Back --> FPN["Multi-Scale FPN/PAN (P3, P4, P5)"]
  FPN --> Head["Decoupled Class + Box Heads"]
  Head --> Post["NMS (or Hungarian 1-to-1)"]`,
    },
  },

  "ai-ml-computer-vision-in-depth-semantic-segmentation": {
    intro: `Bounding boxes are rough rectangles—useless when a self-driving car needs the **exact drivable road polygon** or a radiologist needs the **exact millimeter boundary of a tumor**. **Segmentation** classifies **every single pixel** in the image, evolving from classic **U-Net** encoder-decoders to universal promptable foundation models like **SAM 2 (Segment Anything)**.

| Task | What it outputs | Example |
|---|---|---|
| Semantic Segmentation | Class ID per pixel (merges same-class objects) | All cars = class 3, road = class 1 |
| Instance Segmentation | Separate pixel mask per individual object | Car #1 mask, Car #2 mask (ignores "stuff" like sky) |
| Panoptic Segmentation | Both individual instances + background stuff | Every pixel assigned both class & instance ID |`,
    prereq: `Convolutions, receptive fields, and cross-entropy loss.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| mIoU & Dice Score | Know $\\text{Dice} = \\frac{2\\vert A \\cap B\\vert}{\\vert A\\vert  + \\vert B\\vert}$ | Much better than pixel accuracy when background is 98% of pixels! |
| Skip connections | Concatenate high-res encoder features into decoder | Restores razor-sharp object edges lost during downsampling |`,
    foundations: `### Why Pixel Accuracy Lies & Dice + Focal Loss Wins

Suppose a brain tumor covers **1% of pixels** and healthy tissue covers **99%**. A broken model predicting "healthy" for **every** pixel gets **99.0% pixel accuracy**—and kills the patient! **Dice Loss** ($1 - \\frac{2\\sum p_i y_i + \\epsilon}{\\sum p_i + \\sum y_i + \\epsilon}$) directly optimizes mask overlap regardless of background dominance. In practice, **BCE/Focal Loss + Dice Loss** gives both smooth gradients and razor-sharp boundaries.

### U-Net, Mask2Former, and Promptable SAM 2

- **U-Net**: Symmetric downsample encoder + upsample decoder with **skip connections** copying crisp spatial edges across every resolution—still the undefeated workhorse for medical & satellite imaging.
- **Mask2Former**: Uses Transformer mask queries to unify semantic, instance, and panoptic segmentation in one architecture.
- **SAM / SAM 2**: Separates a heavy image encoder (run once) from a tiny 10 ms prompt decoder taking clicks, boxes, or text—enabling zero-shot interactive masking across images and video!`,
    concepts: [
      {
        title: "Encoder-decoder skip connections and receptive-field preservation",
        body: `Deep layers know **what** an object is (high semantics, coarse 16×16 grid); shallow layers know **where** the exact edges are (high resolution, low semantics). U-Net concatenates shallow encoder maps directly into the upsampling decoder—combining both without losing fine borders.

\`\`\`widget
{"kind":"convvision","preset":"conv"}
\`\`\`

**Predict → Test → Explain.** Inspect how convolution stride and kernel size shrink spatial dimensions in the vision lab: every stride-2 downsample halves resolution, which is why skip connections or dilated (atrous) convolutions are essential to recover pixel-level borders.

> **Common traps.** Using transposed convolutions (\`ConvTranspose2d\`) with mismatched kernel/stride sizes—this creates infamous **checkerboard artifacts**! Prefer bilinear upsampling followed by a clean 3×3 convolution.`,
      },
      {
        title: "Evaluating boundary quality vs interior bulk (mIoU & Boundary IoU)",
        body: `A large object (like a bus) has 95% interior pixels and only 5% edge pixels—so standard mIoU barely penalizes jagged, sloppy edges! Track **Boundary IoU** (IoU computed strictly within a thin $d$-pixel band around the contour) for matting, robotics, and medical contouring.`,
      },
      {
        title: "Bootstrapping segmentation datasets with SAM + Grounding",
        body: `Hand-drawing pixel polygons takes 5–10 minutes per image! Modern teams pair a box detector (or Grounding DINO) with **SAM 2** to auto-generate 90%-accurate pixel masks in milliseconds, letting human annotators simply **verify and tweak**—cutting labeling cost by 10x.`,
      },
    ],
    worked: [
      {
        title: "Why Dice Loss rescues a 1% foreground medical mask",
        body: `**Image:** $100 \\times 100 = 10{,}000$ pixels; true tumor = 100 pixels (1%).
- **All-zero collapsed model:** Pixel Accuracy = **99.0%**, Dice = **0.00**, Dice Loss = **1.00** (maximum alarm!).
- **Good model (80 TP, 20 FN, 20 FP):** Dice = $\\frac{2 \\times 80}{100 + 100} = \\mathbf{0.80}$, IoU = $\\frac{80}{120} = \\mathbf{0.667}$.
Dice immediately exposes collapsed all-background models that pixel accuracy hides!`,
      },
      {
        title: 'Hand-computing Dice Loss vs. Cross-Entropy on a 1% tumor pixel mask',
        body: `**Image:** 10,000 pixels (100 tumor = 1%, 9,900 background = 99%).
- **Trivial all-zero predictor:** Pixel accuracy = **99.0%**, Cross-Entropy = tiny $\\!0.05$! Yet **mIoU = 0.00** and **Dice = 0.00** (complete clinical failure!).
- **Dice Loss** ($\\!1 - \\frac{2\\sum p_i y_i + \\epsilon}{\\sum p_i + \\sum y_i + \\epsilon}$): evaluates to **1.00** (maximum penalty!) on the all-zero predictor, directly optimizing foreground overlap regardless of background pixel count. Production segmentation combines \`0.5 * CrossEntropy + 0.5 * DiceLoss\`.`,
      },
    ],
    exam: [
      {
        question: "Why is pixel accuracy a dangerous metric for medical or defect segmentation?",
        answer: "When foreground defects occupy <1–2% of the image, predicting all-background achieves 98–99% pixel accuracy while completely missing every single target. Use Dice or mIoU instead.",
      },
      {
        question: "Why do U-Net architectures concatenate early encoder feature maps into late decoder stages?",
        answer: "Repeated downsampling discards precise spatial edge coordinates; skip connections restore high-resolution boundary detail while late decoder layers supply global semantic context.",
      },
      {
        question: 'Why do U-Net skip connections concatenate high-resolution encoder feature maps directly into the decoder instead of relying on the bottleneck alone?',
        answer: 'Downsampling in the encoder builds global semantic context (\'this is a road\') but discards exact pixel coordinates. Skip connections inject sharp, high-frequency spatial edges directly into matching decoder scales so segmentation masks snap cleanly to object boundaries.',
      },
    ],
    cheat: [
      "Never judge imbalanced segmentation by pixel accuracy—use Dice, mIoU, and Boundary IoU.",
      "Train with combined Focal/BCE + Dice Loss for smooth convergence and sharp masks.",
      "Prefer Bilinear Upsample + 3x3 Conv over ConvTranspose2d to prevent checkerboard artifacts.",
      "Use Box Detector + SAM 2 to auto-label pixel masks 10x faster.",

      'Trap to avoid — Using transposed convolutions (`ConvTranspose2d`) with mismatched kernel/stride sizes—this creates infamous **checkerboard artifacts**!',

      'When foreground defects occupy <1–2% of the image, predicting all-background achieves 98–99% pixel accuracy while completely missing every single target.',
    ],
    recap: `Pixel-accurate segmentation combines global semantics with high-resolution skip edges, trains with overlap-aware Dice + Focal losses, and leverages promptable SAM 2 pipelines to slash annotation cost.`,
    code: {
      title: "Differentiable Soft Dice Loss for binary segmentation in PyTorch",
      language: "python",
      code: `import torch

def soft_dice_loss(logits: torch.Tensor, targets: torch.Tensor, eps: float = 1e-6) -> torch.Tensor:
    probs = torch.sigmoid(logits)
    inter = (probs * targets).sum(dim=(1, 2, 3))
    denom = probs.sum(dim=(1, 2, 3)) + targets.sum(dim=(1, 2, 3))
    dice = (2.0 * inter + eps) / (denom + eps)
    return 1.0 - dice.mean()

logits = torch.randn(2, 1, 32, 32)
mask = (torch.rand(2, 1, 32, 32) > 0.95).float()
print("Soft Dice Loss:", round(soft_dice_loss(logits, mask).item(), 4))`,
      explanation: "Directly optimizes F1/Dice mask overlap across imbalanced foreground masks.",
    },
    diagram: {
      title: "In Depth Semantic Segmentation — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  In["Image"] --> E1["Enc 1 (Full Res)"] --> E2["Enc 2"] --> Bot["Bottleneck (Global Semantics)"]
  Bot --> D2["Dec 2"] --> D1["Dec 1"] --> Mask["Pixel Mask (Dice + BCE)"]
  E1 -.->|Skip Edges| D1
  E2 -.->|Skip| D2`,
    },
  },

  "ai-ml-computer-vision-in-depth-vision-transformers": {
    intro: `For a decade, CNNs ruled vision because convolutions baked in **local translation equivariance**. **Vision Transformers (ViT)** asked a bold question: what if we chop an image into 16×16 patches, treat each patch like a word token, and feed them straight into a standard Transformer? With enough data (or self-supervised pretraining like **DINOv2 / SigLIP**), ViTs shatter CNN ceilings because every patch attends globally from Layer 1!

| Property | CNN (ConvNeXt / ResNet) | Vision Transformer (ViT / DINOv2) |
|---|---|---|
| Inductive bias | Strong local smoothness + translation | Minimal—learns geometry purely from data |
| Receptive field at Layer 1 | Tiny (3×3 or 7×7 pixels) | **Global** (entire image immediately!) |
| Small-dataset behavior (from scratch) | Stronger | Overfits badly unless pretrained (or distilled: DeiT) |
| Scaling to 1B+ images | Saturates earlier | Scales smoothly with compute & multimodal fusion |`,
    prereq: `Self-attention, positional embeddings, and CNN basics.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Patchify op | Know \`Conv2d(3, D, kernel=16, stride=16)\` IS patchification | Turns $(3, 224, 224)$ into $14 \\times 14 = 196$ tokens of dim $D$ |
| Quadratic cost in resolution | Know doubling $H$ and $W$ multiplies tokens $N$ by **4x**, and attention $N^2$ by **16x**! | Drives hierarchical ViTs (Swin) and FlashAttention |`,
    foundations: `### How Patch Embeddings & 2D Position Work

A 224×224 image sliced into 16×16 patches yields $N = (224/16)^2 = 196$ patch tokens. Add a learnable \`[CLS]\` token (or use global average pooling) plus **2D positional embeddings** (or **2D RoPE**, which extrapolates cleanly to arbitrary aspect ratios and resolutions without distorting objects!).

### Self-Supervised Vision Backbones: MAE, DINOv2, and SigLIP

Never train a ViT from scratch on 5,000 images! Start from a foundation backbone:
- **DINOv2**: Self-supervised student-teacher distillation on raw images—learns astonishingly crisp spatial correspondence, depth, and object boundaries without a single human label!
- **SigLIP / CLIP**: Image-text contrastive pretraining—ideal for zero-shot classification, retrieval, and connecting to LLMs.`,
    concepts: [
      {
        title: "Patch size vs token count and the 16x resolution explosion",
        body: `Shrinking patch size from 16×16 to 8×8 quadruples sequence length $N$ and multiplies attention FLOPs by **16x**! That is why **Swin Transformer** uses shifted local windows (linear $O(N)$ complexity) for high-res dense prediction, while vanilla ViTs pair 14×14 patches with **FlashAttention** and **Register Tokens** (extra dummy tokens that absorb high-norm background artifacts!).

\`\`\`widget
{"kind":"convvision","preset":"vit"}
\`\`\`

**Predict → Test → Explain.** Switch to the **ViT Patches** tab in the vision lab and shrink patch size from \`32\` to \`8\`: watch the token grid explode from 49 to 784 tokens—and notice how finer patches capture tiny details at steep quadratic attention cost!

> **Common traps.** Training a vanilla ViT from scratch on a 10,000-image medical dataset and concluding "ViTs are worse than ResNet"! ViTs lack local convolutional priors—always fine-tune a **pretrained DINOv2 / SigLIP / ImageNet-21k** checkpoint (or use heavy RandAugment + Mixup + CutMix).`,
      },
      {
        title: "Register tokens: fixing weird ViT attention artifacts",
        body: `Researchers discovered that vanilla ViTs repurposed random low-information background patches as temporary "scratchpad memory," producing bizarre high-norm outlier tokens that ruined attention maps. Adding 4 learnable **Register Tokens** (discarded at output) gives the model clean scratchpad slots and makes attention maps dramatically cleaner.`,
      },
      {
        title: "Choosing between ConvNeXt, Swin, and DINOv2 in production",
        body: `- **Mobile / Edge (<20 ms CPU/NPU)**: ConvNeXt-Tiny / MobileNetV4.
- **Dense high-res segmentation/detection**: Swin / DINOv2 + FPN adapter.
- **Multimodal / VLM / Semantic Retrieval**: SigLIP / DINOv2-Large.`,
      },
    ],
    worked: [
      {
        title: "Calculating patch tokens & attention matrix size at 224px vs 896px",
        body: `**Patch size $P = 16$:**
- At 224×224: $N = (224/16)^2 = \\mathbf{196}$ tokens $\\implies N^2 = \\mathbf{38{,}416}$ attention pairs.
- At 896×896 (4x resolution): $N = (896/16)^2 = \\mathbf{3{,}136}$ tokens $\\implies N^2 = \\mathbf{9{,}834{,}496}$ attention pairs (**256x more attention ops!**).
That is why high-resolution ViTs MUST use FlashAttention, windowed attention (Swin), or dynamic tiling.`,
      },
      {
        title: 'Calculating ViT patch sequence length and quadratic attention scaling',
        body: `**Setup.** ViT-Base with patch size $P = 16$:
- At \`224×224\`: $N = (224/16)^2 = 14^2 = \\mathbf{196}$ patches (+1 \`[CLS]\` = 197 tokens). Attention matrix: $\\!197^2 \\approx 38.8\\text{K}$ entries per head.
- At \`896×896\` ($\\!4\\times$ higher resolution): $N = 56^2 = \\mathbf{3{,}136}$ patches ($\\!16\\times$ more tokens!). Attention matrix: $\\!3{,}136^2 \\approx \\mathbf{9.83\\text{M}}$ entries — a **256× blow-up** in attention FLOPs!
**Fix:** Hierarchical window attention (**Swin Transformer**) or FlashAttention + RoPE-2D keeps high-resolution ViTs tractable.`,
      },
    ],
    exam: [
      {
        question: "Why does doubling both height and width of an image increase standard ViT self-attention compute by 16x?",
        answer: "Doubling height and width quadruples the number of image patches ($N \\to 4N$). Because global self-attention scales quadratically as $O(N^2)$, compute scales by $(4)^2 = 16\\times$.",
      },
      {
        question: "Why are DINOv2 features often preferred over CLIP features for dense tasks like depth estimation or segmentation?",
        answer: "CLIP is trained only to match global image captions, which blurs fine spatial details; DINOv2 uses self-supervised local-to-global patch distillation, preserving rich pixel-level geometric and semantic structure.",
      },
      {
        question: 'Why does a vanilla ViT trained from scratch on a small 10,000-image dataset underperform a ResNet-50, yet surpass ResNet-50 when pretrained on 100M+ images?',
        answer: 'CNNs bake in strong spatial **inductive biases** (locality and translation equivariance), making them highly data-efficient on small datasets. Vanilla ViT has almost no spatial bias — it must learn locality from scratch via global self-attention, which overfits on 10K images but scales far better with massive pretraining data.',
      },
    ],
    cheat: [
      "Patchify = `Conv2d(3, D, kernel_size=P, stride=P)` + 2D positional encoding (2D RoPE for flexible resolution).",
      "Never train a vanilla ViT from scratch on small data—fine-tune DINOv2 or SigLIP.",
      "Doubling resolution = 4x tokens = 16x attention FLOPs; use FlashAttention, Swin windows, or tiling.",
      "Register tokens eliminate high-norm background artifact patches in ViT attention maps.",

      'Trap to avoid — Training a vanilla ViT from scratch on a 10,000-image medical dataset and concluding "ViTs are worse than ResNet"!',

      'Doubling height and width quadruples the number of image patches ($N \\to 4N$).',
    ],
    recap: `Vision Transformers unify vision and language under one global-attention architecture—leverage pretrained DINOv2/SigLIP backbones, respect the 16x resolution-scaling law, and use 2D RoPE + FlashAttention for flexible high-res perception.`,
    code: {
      title: "Minimal ViT Patch Embedding + Register Tokens in PyTorch",
      language: "python",
      code: `import torch, torch.nn as nn

class PatchEmbedWithRegisters(nn.Module):
    def __init__(self, patch: int = 16, dim: int = 384, n_reg: int = 4):
        super().__init__()
        self.proj = nn.Conv2d(3, dim, kernel_size=patch, stride=patch)
        self.cls = nn.Parameter(torch.randn(1, 1, dim) * 0.02)
        self.regs = nn.Parameter(torch.randn(1, n_reg, dim) * 0.02)

    def forward(self, img: torch.Tensor) -> torch.Tensor:
        B = img.shape[0]
        patches = self.proj(img).flatten(2).transpose(1, 2)  # (B, N, D)
        return torch.cat([self.cls.expand(B, -1, -1), self.regs.expand(B, -1, -1), patches], dim=1)

pe = PatchEmbedWithRegisters()
print("Sequence shape:", pe(torch.randn(2, 3, 224, 224)).shape)  # (2, 1 + 4 + 196 = 201, 384)`,
      explanation: "Converts RGB images directly into ViT patch tokens prepended with a [CLS] token and 4 register tokens.",
    },
    diagram: {
      title: "In Depth Vision Transformers — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Img["Image (H x W x 3)"] --> Patch["Conv2d Patchify (P x P)"]
  Patch --> Pos["+ 2D RoPE + [CLS] + Registers"]
  Pos --> Blocks["L Transformer Encoder Blocks"]
  Blocks --> Out["Global Embed / Dense Feature Map"]`,
    },
  },

  "ai-ml-computer-vision-in-depth-diffusion-models-in-practice": {
    intro: `Diffusion models learn to generate photorealistic images by mastering the **reverse of entropy**: take a clean image, add tiny Gaussian noise over $T$ steps until it is pure TV static, and train a neural network (U-Net or **DiT**) to predict the noise (or straight-line velocity) at any step $t$. In practice, mastering **latent VAEs, noise schedules, Flow Matching, LoRA fine-tuning, and ControlNet** is what turns theory into crisp, controllable visual generation.

| Component | Role | Practical gotcha |
|---|---|---|
| VAE (Autoencoder) | Compresses pixels $\\!8\\times$ spatially to latent $z$ | 16-channel VAEs render crisp small text; 4-channel VAEs blur it |
| Denoiser (U-Net / DiT) | Predicts $\\epsilon$, $v$, or flow velocity $x_1 - x_0$ | DiT scales cleanly with patch attention & text cross-attention |
| Sampler (DDIM / DPM++ / Euler) | Integrates reverse ODE/SDE in 8–30 steps | Straight Rectified Flow paths need far fewer steps |`,
    prereq: `Gaussian distributions, VAEs, and Transformer attention.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Forward diffusion | Read $x_t = \\sqrt{\\bar{\\alpha}_t} x_0 + \\sqrt{1 - \\bar{\\alpha}_t} \\epsilon$ | Closed-form jump to **any** noise level $t$ in 1 op! |
| Zero-SNR terminal noise | Know incomplete noise at $t=T$ breaks pure black/white images | Use v-prediction or Flow Matching for full dynamic range |`,
    foundations: `### From DDPM Noise Prediction to Rectified Flow Matching

In **DDPM**, the forward process adds noise along a curved schedule $\\bar{\\alpha}_t$, and the model minimizes $\\|\\epsilon - \\epsilon_\\theta(x_t, t, c)\\|^2$. **Flow Matching** (used in Flux, SD3, Wan) simplifies this dramatically: interpolate linearly between pure noise $x_0 \\sim \\mathcal{N}(0, I)$ and clean latent $x_1$:
$$x_t = (1 - t) x_0 + t x_1, \\qquad \\mathcal{L} = \\mathbb{E}\\big[\\|v_\\theta(x_t, t, c) - (x_1 - x_0)\\|^2\\big]$$
Because the target velocity $(x_1 - x_0)$ is a straight line, Euler ODE sampling produces crisp high-res images in just 15–25 steps!

### Subject & Style Customization: LoRA + DreamBooth

To teach a diffusion model a specific product bottle or art style with just **10–25 photos**, train a **LoRA on the DiT/U-Net attention projections** using a unique rare trigger token (e.g., \`sks_sneaker\`) plus **prior-preservation images** so the model doesn't forget what normal sneakers look like.`,
    concepts: [
      {
        title: "Classifier-Free Guidance (CFG), negative prompts, and seed reproducibility",
        body: `During training, randomly drop the text condition $c$ 10% of the time so the same model learns both conditional and unconditional generation. At inference, extrapolate away from the unconditional (or negative prompt) direction: $\\hat{v} = v_{\\text{neg}} + w(v_{\\text{pos}} - v_{\\text{neg}})$.

\`\`\`widget
{"kind":"diffusion","preset":"cfg"}
\`\`\`

**Predict → Test → Explain.** Adjust the step count and CFG guidance slider in the Diffusion lab: see why sweet-spot CFG ($\\!4\\text{--}8$) sharpens prompt alignment while extreme CFG ($>12$) clips colors and causes unnatural contrast!

> **Common traps.** Training a DreamBooth/LoRA for 3,000 steps on 15 images! The model memorizes the exact training backgrounds and refuses to put the product in new scenes. Watch validation samples every 100 steps—usually **400–800 steps** at LR $\\!10^{-4}$ is the sweet spot.`,
      },
      {
        title: "Spatial conditioning: ControlNet and T2I-Adapter",
        body: `ControlNet clones the encoder blocks of a diffusion model, feeds in a structural map (Canny edges, Depth map, OpenPose skeleton, or Segmentation map), and injects the features via **zero-initialized 1×1 convolutions**—so at Step 0 it causes zero disruption to the pretrained generator!`,
      },
      {
        title: "Evaluating visual generation beyond FID",
        body: `**FID (Fréchet Inception Distance)** correlates poorly with human aesthetic taste and text-following accuracy! Pair **CLIPScore / VQAScore** (does the image actually contain "three red apples on a blue plate"?) with human/VLM preference win-rates (GenEval / DPG-Bench).`,
      },
    ],
    worked: [
      {
        title: "Fixing washed-out dark scenes in a custom diffusion fine-tune",
        body: `**Symptom.** Prompting "a pitch-black starry night sky" always comes out muddy mid-gray!

**Root cause.** Legacy linear $\\beta$-schedule left tiny residual signal ($\\text{SNR} > 0$) at final step $t=T$ during training, so the model learned to match the training set's average brightness (~0.5 gray) whenever starting from pure zero-mean Gaussian noise!

**Fix.** Switch to **Zero Terminal SNR** + **v-prediction** (or **Flow Matching**), restoring deep blacks and bright highlights immediately.`,
      },
      {
        title: 'Computing the exact closed-form noisy sample $x_t$ at any diffusion timestep $t$',
        body: `**Forward diffusion closed form:** Given clean latent $x_0$ and cumulative noise schedule $\\bar{\\alpha}_t = \\prod_{s=1}^t (1 - \\beta_s)$:
$$x_t = \\sqrt{\\bar{\\alpha}_t}\\, x_0 + \\sqrt{1 - \\bar{\\alpha}_t}\\, \\epsilon, \\qquad \\epsilon \\sim \\mathcal{N}(0, I)$$
- At $t = 0$: $\\bar{\\alpha}_0 = 1 \\implies x_0$ (pure signal).
- At $t = 500$ (midpoint, $\\bar{\\alpha}_{500} = 0.25$): $x_{500} = 0.5\\, x_0 + 0.866\\, \\epsilon$ (SNR = $\\!0.25 / 0.75 = 0.33$).
- At $t = 1000$: $\\bar{\\alpha}_{1000} \\approx 0 \\implies x_{1000} \\approx \\epsilon$ (pure Gaussian noise).
Notice we jump directly to any random $t$ in $O(1)$ during training without stepping through $t-1$!`,
      },
    ],
    exam: [
      {
        question: "Why does ControlNet initialize its connecting 1x1 convolutions to all zeros?",
        answer: "Zero-initialization guarantees that at Step 0 of training, the ControlNet branch adds zero noise to the frozen pretrained diffusion backbone, preserving image quality while gradients smoothly learn spatial conditioning.",
      },
      {
        question: "Why does Rectified Flow Matching need far fewer sampling steps than classic DDPM?",
        answer: "Flow Matching trains a velocity field along straight linear trajectories from noise to data, minimizing curvature discretization error so an Euler solver reaches crisp images in ~15–25 steps instead of hundreds.",
      },
      {
        question: 'Why does DDIM (or DPM-Solver / Flow Matching ODE) generate crisp images in 15–25 steps while original DDPM needed 1,000 steps?',
        answer: 'DDPM takes tiny stochastic Markov steps with fresh Gaussian noise injected at every step, requiring small step sizes for accuracy. DDIM and Flow Matching solve the corresponding **deterministic probability-flow ODE** with straighter trajectories and higher-order numerical integrators, allowing 40× larger step sizes with minimal quality loss.',
      },
    ],
    cheat: [
      "Latent diffusion runs in 8x-compressed VAE space; 16-channel VAEs preserve crisp small text.",
      "Flow Matching learns straight velocity paths $v = x_1 - x_0$ for fast 15–25 step generation.",
      "Use ControlNet (zero-conv init) for exact geometry and 10–25 image LoRAs (early-stopped!) for subjects.",
      "Evaluate with VQAScore/GenEval for prompt adherence, not FID alone.",

      'Trap to avoid — Training a DreamBooth/LoRA for 3,000 steps on 15 images!',

      'Zero-initialization guarantees that at Step 0 of training, the ControlNet branch adds zero noise to the frozen pretrained diffusion backbone, preserving image.',
    ],
    recap: `Practical diffusion engineering pairs straight-path Flow Matching DiTs with high-channel VAEs, calibrated CFG, zero-conv ControlNets, and disciplined LoRA early stopping—evaluated on prompt faithfulness, not just FID.`,
    code: {
      title: "Flow Matching training loss step in 12 lines of PyTorch",
      language: "python",
      code: `import torch, torch.nn.functional as F

def flow_matching_loss(model, x1: torch.Tensor) -> torch.Tensor:
    B = x1.shape[0]
    x0 = torch.randn_like(x1)
    t = torch.rand(B, 1, 1, 1, device=x1.device)
    xt = (1.0 - t) * x0 + t * x1          # straight-line interpolation
    target_v = x1 - x0                    # constant velocity along path
    pred_v = model(xt, t.view(B))
    return F.mse_loss(pred_v, target_v)

toy_net = lambda xt, t: torch.zeros_like(xt)
print("Flow loss:", round(flow_matching_loss(toy_net, torch.randn(4, 16, 8, 8)).item(), 4))`,
      explanation: "Implements the exact straight-line Rectified Flow objective powering modern image and video generators.",
    },
    diagram: {
      title: "Diffusion Models In Practice — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Noise["Gaussian Noise x0"] --> Flow["DiT Velocity Field v(xt, t, text)"]
  Ctrl["ControlNet (Depth/Edges)"] --> Flow
  Flow -->|15-25 Euler Steps| Lat["Clean Latent x1"]
  Lat --> VAE["16-ch VAE Decoder -> RGB Image"]`,
    },
  },

  "ai-ml-computer-vision-in-depth-video-understanding": {
    intro: `Video is **not just a pile of independent images**—whether someone is **opening** a door or **closing** a door looks identical in any single frame! Video understanding adds the **temporal axis** ($T \\times H \\times W$), where the central engineering battle is capturing motion and long-range narrative without letting 3D spatiotemporal tokens blow up GPU memory.

| Architecture | How it models time | Strengths | Bottleneck |
|---|---|---|---|
| 2D Backbone + Temporal Pool | Runs image CNN/ViT per frame, averages | Ultra-fast, trivial to deploy | Blind to directional motion (open vs close) |
| 3D Space-Time ViT (ViViT / VideoMAE) | 3D tubelet patches $(2 \\times 16 \\times 16)$ + full/factorized attn | Strong action & motion recognition | Expensive on >1-minute clips |
| Long-Video VLM (Adaptive Sampling + Memory) | Keyframes + token compression + audio ASR | Hours-long movies, lectures, surveillance | Needs smart keyframe selection |`,
    prereq: `Vision Transformers, 2D convolutions, and multimodal token budgets.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Tubelet embedding | Know 3D patch $(t=2, h=16, w=16)$ halves temporal tokens | Exploits huge redundancy between adjacent video frames |
| Temporal aliasing | Sampling at 0.2 FPS misses a 1-second tennis serve | Match FPS strictly to event duration! |`,
    foundations: `### Factorized Space-Time Attention (Taming $O((T \\cdot N)^2)$)

For a 32-frame clip with 196 patches/frame, joint spatiotemporal attention computes $(32 \\times 196)^2 \\approx 39\\text{M}$ pairs per head! **Factorized Attention (TimeSformer / ViViT)** alternates **Spatial Attention** (within each frame, $T \\cdot N^2$) and **Temporal Attention** (same patch across frames, $N \\cdot T^2$)—slashing compute by **10x+** while capturing full motion.

### Event Localization & Long-Video Compression

For hour-long videos (sports games, security feeds, meetings):
1. **Stage 1 (Cheap filter)**: Extract 1 FPS thumbnails + audio transcript + shot-boundary histogram diffs.
2. **Stage 2 (Token merging / pooling)**: Compress static background patches across adjacent frames (80% of surveillance pixels don't move!).
3. **Stage 3 (High-FPS zoom)**: Run dense 8–15 FPS analysis **only** on the 15-second candidate windows where action occurs!`,
    concepts: [
      {
        title: "Choosing frame sampling rate (FPS) and token compression",
        body: `Blindly sampling every video at 1 FPS wastes tokens on static slides and misses fast sports fouls or surgical gestures! Match sampling to motion physics: **scene-change keyframes** for presentations, **1–2 FPS** for daily activities, and **8–16 FPS bursts** for fast physical actions.

\`\`\`widget
{"kind":"convvision","preset":"vit"}
\`\`\`

**Predict → Test → Explain.** Look at the patch token count in the ViT lab and multiply it by 32 or 64 frames: even a 30-second video easily hits 15,000+ visual tokens unless you apply 3D tubelets, spatial 2x2 token merging, or adaptive keyframe selection!

> **Common traps.** Evaluating a video action model on single-frame bias benchmarks (like Kinetics, where seeing a swimming pool predicts "swimming" without watching motion!). Always test temporal sensitivity by **reversing video frame order**—if accuracy doesn't drop, your model isn't actually using time!`,
      },
      {
        title: "Optical flow vs end-to-end 3D / VideoMAE pretraining",
        body: `Classic two-stream networks computed expensive **Optical Flow** (pixel velocity vectors) alongside RGB. Modern self-supervised **VideoMAE** (masking 90% of spatiotemporal tubelets and reconstructing them!) forces ViTs to learn motion physics directly from raw RGB pixels at much lower serving latency.`,
      },
      {
        title: "Temporal Action Localization (TAL) and timestamp grounding",
        body: `Answering "At what exact timestamp did the player score?" requires explicit **timestamp tokens** interleaved with frame embeddings (e.g., \`<00:14> [frame_tokens] <00:15> [frame_tokens]\`) and evaluating with **Temporal IoU (tIoU)** over predicted \`[start, end]\` intervals.`,
      },
    ],
    worked: [
      {
        title: "Detecting single-frame bias in a warehouse safety classifier",
        body: `**Test.** Your model classifies "safe box lift" vs "unsafe bending lift" with 91% validation accuracy.
**Sanity check:** Randomly shuffle the frame order of every validation clip and re-evaluate.
- **Result:** Accuracy stays **89%**!
- **Diagnosis:** The model memorized worker vest colors and camera angles instead of lifting motion. Switching from 2D frame averaging to a 3D temporal backbone + multi-camera data augmentation fixes true motion learning!`,
      },
      {
        title: 'Estimating GPU token budget for uniform frame sampling vs. 3D tubelet tokenization',
        body: `**Video:** 60-second clip at 30 FPS = 1,800 frames.
- Naive frame-by-frame ViT (256 tokens/frame): $\\!1800 \\times 256 = \\mathbf{460{,}800\\text{ tokens}}$ — impossible!
- **Temporal subsampling (1 FPS)** + **2×2×2 spacetime tubelets** (merging 2 consecutive frames & 4× spatial pooling $\\to 64$ tokens/pair): $\\!30 \\times 64 = \\mathbf{1{,}920\\text{ tokens}}$ — a **240× reduction** that fits comfortably inside a single VLM forward pass while preserving action dynamics!`,
      },
    ],
    exam: [
      {
        question: "How can you quickly test whether a video classifier is genuinely using temporal motion rather than single-frame background shortcuts?",
        answer: "Evaluate the trained model on validation clips with their frame order reversed or randomly shuffled. If accuracy barely drops, the model is relying on static scene cues rather than temporal dynamics.",
      },
      {
        question: "Why does VideoMAE use a 90% masking ratio compared to image MAE's 75%?",
        answer: "Adjacent video frames are highly redundant in time; a 90% tubelet masking ratio prevents trivial interpolation from neighboring frames and forces the encoder to learn true motion and object dynamics.",
      },
      {
        question: 'Why does temporal averaging of single-frame CLIP embeddings fail to distinguish \'opening a door\' from \'closing a door\'?',
        answer: 'Temporal average pooling is **permutation-invariant** — reversing the video frame order produces the exact same average embedding! Distinguishing directional motion requires temporal ordering via 3D convolutions, temporal positional embeddings, or cross-frame attention.',
      },
    ],
    cheat: [
      "Test temporal sensitivity by reversing/shuffling frames—catch single-frame bias early!",
      "Use factorized space-time attention and 3D tubelets to avoid quadratic $(T \\cdot N)^2$ blowup.",
      "Match FPS to event speed: scene-change keyframes for slides, coarse-to-fine high-FPS zoom for fast actions.",
      "Interleave explicit timestamp tokens + audio ASR for accurate long-video grounding.",

      'Trap to avoid — Evaluating a video action model on single-frame bias benchmarks (like Kinetics, where seeing a swimming pool predicts "swimming" without watching motion!).',

      'Evaluate the trained model on validation clips with their frame order reversed or randomly shuffled.',
    ],
    recap: `Video understanding balances temporal fidelity against massive spatiotemporal token volume—verify genuine motion learning with frame-reversal tests, use factorized/tubelet architectures, and apply coarse-to-fine keyframe sampling on long videos.`,
    code: {
      title: "Fast pixel-diff keyframe extractor to drop redundant static frames",
      language: "python",
      code: `import torch

def extract_keyframes(frames: torch.Tensor, diff_threshold: float = 0.08) -> list[int]:
    # frames: (T, C, H, W) normalized in [0, 1]
    kept = [0]
    for t in range(1, frames.shape[0]):
        mean_diff = (frames[t] - frames[kept[-1]]).abs().mean().item()
        if mean_diff >= diff_threshold:
            kept.append(t)
    return kept

# 5 identical frames, then a scene change at t=5
clip = torch.zeros(7, 3, 16, 16)
clip[5:] = 0.9
print("Selected keyframe indices:", extract_keyframes(clip))  # [0, 5]`,
      explanation: "Skips redundant static video frames before expensive VLM/ViT encoding, cutting token budgets 5–20x.",
    },
    diagram: {
      title: "In Depth Video Understanding — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Vid["Raw Video + Audio"] --> KF["Adaptive Keyframes + ASR"]
  KF --> Tube["3D Tubelets / Token Compression"]
  Tube --> Attn["Factorized Space-Time Transformer"]
  Attn --> Out["Action / Timestamp [start, end]"]`,
    },
  },

  "ai-ml-computer-vision-in-depth-multi-object-tracking-from-detections-to-persistent-identities": {
    intro: `An object detector sees every video frame as if it has **amnesia**—it knows there are 4 cars in Frame 10 and 4 cars in Frame 11, but has no idea **which** car is which! **Multi-Object Tracking (MOT)** links per-frame detections across time into persistent trajectories (\`ID #1, ID #2, ...\`)—surviving occlusions, motion blur, and crossing paths via **Tracking-by-Detection (Kalman Filter + Hungarian Matching + Re-ID)**.

| Tracker | Motion model | Uses appearance Re-ID? | Strengths |
|---|---|---|---|
| SORT | Kalman Filter + IoU | No | Blazingly fast (500+ FPS), fails on occlusion |
| ByteTrack | Kalman + **2-stage high+low conf** matching | No | Recovers occluded blurry objects cleanly! |
| BoT-SORT / StrongSORT | Kalman + Camera Motion Comp. + Re-ID | Yes | Best ID consistency on moving cameras & crossings |`,
    prereq: `Object detection (IoU), linear state updates, and bipartite matching.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Kalman Filter | Predict next box position from velocity, then fuse noisy measurement | Smooths jitter and predicts position during brief occlusion |
| Hungarian Algorithm | Find optimal 1-to-1 assignment minimizing total cost matrix | Solves matching $M$ tracks to $N$ detections in $O(n^3)$ |`,
    foundations: `### ByteTrack's Brilliant Insight: Don't Throw Away Low-Confidence Boxes!

Traditional trackers discarded every YOLO detection below confidence 0.50—which immediately broke tracks whenever a person walked halfway behind a pillar (confidence drops to 0.25!). **ByteTrack** runs a **two-stage Hungarian match**:
1. **Stage 1**: Match active tracks to **high-confidence** detections ($\\ge 0.50$).
2. **Stage 2**: Match remaining **unmatched** tracks to **low-confidence** detections ($\\!0.10\\text{--}0.50$)!
Since an occluded person's Kalman prediction overlaps the low-confidence box, the track survives seamlessly without creating false alarms from random background noise!

### Evaluating Tracking Correctly: HOTA vs MOTA

Legacy **MOTA** over-weighted detection errors and barely penalized frequent **ID switches** (car #4 suddenly becoming car #19). **HOTA (Higher Order Tracking Accuracy)** balances **Detection Accuracy (DetA)** and **Association Accuracy (AssA)** equally—catching trackers that detect well but scramble identities.`,
    concepts: [
      {
        title: "Track lifecycle state machine: Tentative -> Confirmed -> Lost -> Deleted",
        body: `A real tracker never assigns a permanent ID to a single 1-frame flicker! Every new detection starts as **Tentative** (must match for $N_{\\text{init}} = 3$ consecutive frames to become **Confirmed**). If a confirmed track misses a frame, it stays **Lost** (coasting on Kalman velocity for \`max_age = 30\` frames) so it seamlessly reconnects when emerging from behind a tree.

\`\`\`widget
{"kind":"convvision","preset":"yolo"}
\`\`\`

**Predict → Test → Explain.** Look at overlapping bounding boxes in the YOLO IoU lab: when two pedestrians cross paths, their IoU boxes collide! Pure IoU matching can swap their IDs—which is why combining **IoU cost + cosine distance of a Re-ID appearance embedding** keeps identities locked!

> **Common traps.** Running standard Kalman tracking on a **moving handheld or drone camera** without **Camera Motion Compensation (CMC)**! When the camera pans left, every static box shifts right, shattering Kalman velocity predictions and causing massive ID switches.`,
      },
      {
        title: "Combining Motion (IoU) and Appearance (Re-ID) costs",
        body: `Build the bipartite matching cost matrix as $C_{ij} = \\lambda (1 - \\text{IoU}_{ij}) + (1 - \\lambda) d_{\\text{cos}}(e_i, e_j)$, gating out physically impossible matches (huge spatial jump) with a Mahalanobis or IoU gate before running the Hungarian solver.`,
      },
      {
        title: "Line-crossing counting and dwell-time analytics",
        body: `Counting people crossing a store doorway is notoriously buggy if you only check whether a centroid is inside a zone (jitter on the line double-counts!). Check **signed cross-product direction** of the vector from \`prev_centroid -> curr_centroid\` against the virtual line segment, counting each \`track_id\` at most once per direction.`,
      },
    ],
    worked: [
      {
        title: "Tracing a 2x2 Hungarian assignment when two tracks cross",
        body: `**Cost matrix $C$ (lower = better match):**
- Track 1 $\\to$ Det A: \`0.15\`, Det B: \`0.85\`
- Track 2 $\\to$ Det A: \`0.20\`, Det B: \`0.30\`

**Greedy trap:** If Track 2 grabbed Det A first (cost 0.20), Track 1 gets stuck with Det B (0.85) $\\implies$ total cost **1.05** (ID swap!).
**Hungarian optimal:** Track 1 $\\to$ Det A (0.15) + Track 2 $\\to$ Det B (0.30) $\\implies$ total cost **0.45** (zero ID switches!).`,
      },
      {
        title: 'Tracing ByteTrack\'s two-stage association during a brief crowd occlusion',
        body: `**Scenario.** Track #7 (a pedestrian) walks behind a pillar; YOLO confidence drops from \`0.88\` to \`0.28\`.
- **Standard tracker (threshold 0.50):** Drops the \`0.28\` detection, loses Track #7, and creates a brand-new ID #19 when the person emerges — causing an **ID Switch (IDSW)**!
- **ByteTrack:** Stage 1 matches high-confidence detections (\`>0.50\`) to active tracks. Stage 2 takes remaining unmatched tracks (Track #7) and matches them against **low-confidence detections (\`0.10–0.50\`)** using Kalman-predicted IoU — seamlessly preserving ID #7 across the occlusion!`,
      },
    ],
    exam: [
      {
        question: "How does ByteTrack recover occluded objects without flooding the tracker with false positives?",
        answer: "It matches existing tracks to high-confidence detections first, then uses low-confidence detections ONLY to rescue remaining unmatched active tracks (never to initialize brand-new tracks).",
      },
      {
        question: "Why does HOTA give a more trustworthy tracking score than MOTA?",
        answer: "MOTA is dominated by detection errors and under-penalizes identity switches; HOTA decomposes into Detection Accuracy (DetA) and Association Accuracy (AssA) as their geometric mean, weighting identity persistence equally.",
      },
      {
        question: 'What does HOTA (Higher Order Tracking Accuracy) measure better than classical MOTA?',
        answer: 'MOTA heavily weights raw detection errors (FP + FN) over identity switches, so a detector that flickers IDs constantly can still score high MOTA. **HOTA** decomposes tracking symmetrically into Detection Accuracy ($\\text{DetA}$) and Association Accuracy ($\\text{AssA}$) via $\\text{HOTA} = \\sqrt{\\text{DetA} \\cdot \\text{AssA}}$, penalizing broken long-term trajectories fairly.',
      },
    ],
    cheat: [
      "Tracking-by-Detection = Detector + Kalman Filter + Hungarian Matching (+ Re-ID for crossings).",
      "ByteTrack's 2-stage high+low confidence matching rescues occluded tracks cleanly.",
      "Always use a Tentative -> Confirmed -> Lost (max_age) lifecycle to reject 1-frame flickers.",
      "Add Camera Motion Compensation (CMC) for moving/drone cameras; evaluate with HOTA + ID switches.",

      'Trap to avoid — Running standard Kalman tracking on a **moving handheld or drone camera** without **Camera Motion Compensation (CMC)**!',

      'It matches existing tracks to high-confidence detections first, then uses low-confidence detections ONLY to rescue remaining unmatched active tracks (never to.',
    ],
    recap: `Persistent multi-object tracking turns stateless frame detections into coherent trajectories by pairing Kalman motion prediction, ByteTrack's two-stage Hungarian matching, Re-ID appearance vectors, and clean track-lifecycle state machines.`,
    code: {
      title: "Optimal 1-to-1 track-to-detection matching with SciPy Hungarian solver",
      language: "python",
      code: `import numpy as np
from scipy.optimize import linear_sum_assignment

cost = np.array([
    [0.15, 0.85],  # Track 1 -> Det A, Det B
    [0.20, 0.30],  # Track 2 -> Det A, Det B
])
row_ind, col_ind = linear_sum_assignment(cost)
for t, d in zip(row_ind, col_ind):
    if cost[t, d] < 0.7:  # reject impossible matches
        print(f"Track {t+1} matched -> Det {d+1} (cost={cost[t, d]:.2f})")`,
      explanation: "Finds the globally minimum-cost bipartite assignment between predicted tracks and current-frame detections.",
    },
    diagram: {
      title: "Detections To Persistent Identities — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Det["Frame Detections (High + Low Conf)"] --> S1["Stage 1: Match High-Conf (IoU + ReID)"]
  Kal["Kalman Predicted Tracks"] --> S1
  S1 -->|Unmatched Tracks| S2["Stage 2: ByteTrack Low-Conf Rescue"]
  S2 --> Life["Lifecycle: Tentative / Confirmed / Lost"]`,
    },
  },

  "ai-ml-computer-vision-in-depth-ocr-and-document-ai-in-practice": {
    intro: `Real enterprise documents—scanned PDFs, crooked receipts, multi-column financial tables, handwritten medical forms—destroy naive text extractors! **Document AI** goes far beyond reading isolated characters: it combines **layout analysis**, **reading-order reconstruction**, **table structure parsing**, and **end-to-end Multimodal VLMs** to turn messy pages into verified structured data.

| Pipeline type | How it works | Strengths | Weaknesses |
|---|---|---|---|
| Native PDF Text (\`pymupdf\`) | Reads embedded PDF text stream | Instant, free, 100% exact on clean digital PDFs | Fails on scans, shreds multi-column & tables |
| Modular OCR (Layout + Det + Rec) | Detect blocks/tables $\\to$ PaddleOCR/Surya $\\to$ stitch | Fast, deterministic bounding boxes, local | Error compounding across 4 stages |
| End-to-End Document VLM | High-res page image $\\to$ Markdown/JSON directly | Understands charts, merged table cells, handwriting | Higher GPU cost; can hallucinate if unverified |`,
    prereq: `Multimodal VLMs, bounding boxes, and structured data extraction.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| CER vs WER | Character Error Rate matters for IDs/numbers (\`108\` vs \`180\`) | A single digit typo ruins an invoice even at 99% accuracy! |
| Reading order | Know 2-column PDFs must read Left-Col top-to-bottom BEFORE Right-Col | Naive top-to-bottom sorting scrambles every sentence across columns |`,
    foundations: `### Hybrid Routing: Don't Pay VLM Prices for Digital Text!

Before sending a 50-page PDF to a heavy vision model, inspect each page cheaply:
1. Does the page have a clean embedded text layer **and** zero complex tables/scans? Use fast native extraction (**1 ms/page**).
2. Is it a scan, rotated photo, dense financial table, or diagram? Render at **150–250 DPI** and route to a layout-aware OCR or Document VLM!

### Why Table Extraction Is the Hardest Part of Document AI

Tables encode meaning through **2D alignment** (row headers, merged multi-column headers, footnotes, currency units). Flattening a table to plain text destroys which number belongs to which year! Convert tables into **HTML \`<table>\`** (handles \`colspan\`/\`rowspan\` cleanly) or Markdown, and always verify numeric columns with **arithmetic cross-checks** (do row totals sum to the footer total?).`,
    concepts: [
      {
        title: "DPI, skew, and dynamic resolution for tiny print",
        body: `Rendering a PDF at 72 DPI turns 8pt footnotes into blurry 5-pixel smudges—guaranteed OCR hallucinations! Render scanned documents at **200–300 DPI** (or use dynamic-tiling VLMs) and auto-deskew rotated mobile camera photos before recognition.

\`\`\`widget
{"kind":"convvision","preset":"vit"}
\`\`\`

**Predict → Test → Explain.** Check patch token density in the ViT lab: a dense A4 page needs high-res tiling so small numbers span at least 1–2 patches cleanly—blurry low-res thumbnails cause VLMs to guess plausible-looking **wrong** numbers!

> **Common traps.** Trusting VLM-extracted financial tables without arithmetic validation! VLMs occasionally drop a row or swap two adjacent columns while producing spotless-looking JSON. Always assert row/column sums and cross-check critical totals against the PDF text layer when available.`,
      },
      {
        title: "Evaluating Document AI: CER, TEDS (Tables), and Field Exact Match",
        body: `Raw string BLEU hides fatal extraction errors. Measure:
- **CER (Character Error Rate)** for raw transcription.
- **TEDS (Tree-Edit-Distance-based Similarity)** for HTML table structure + cell accuracy.
- **Field-level Exact Match** on normalized dates, currencies, and IDs.`,
      },
      {
        title: "Bounding-box provenance for human-in-the-loop review",
        body: `In accounting, legal, and healthcare apps, humans must verify low-confidence fields in 2 seconds. Return **normalized bounding-box coordinates \`[x1, y1, x2, y2]\`** alongside every extracted value so the UI highlights the exact box on the PDF page!`,
      },
    ],
    worked: [
      {
        title: "Fixing scrambled 2-column academic PDF extraction",
        body: `**Symptom.** Standard \`pypdf\` merged Line 1 of Column A directly into Line 1 of Column B, wrecking RAG retrieval.

**Fix:**
1. Run layout detection to segment \`TextBlock\`, \`Table\`, and \`Figure\` bounding boxes.
2. Sort blocks by column cluster ($x$-midpoint) first, then top-to-bottom ($y_1$) inside each column.
3. Convert detected \`Table\` regions into Markdown/HTML via Document VLM. Retrieval Recall@5 jumped from **61% $\\to$ 89%**!`,
      },
      {
        title: 'Fixing reading-order scrambling on two-column academic PDFs and invoices',
        body: `**Bug.** Naive \`pdfplumber\` or OCR sorting strictly by \`(y_top, x_left)\` reads line 1 of Column A concatenated directly into line 1 of Column B — turning a clean two-column table into unreadable gibberish!

**Fix (Layout-First Pipeline):**
1. Run a **layout detector** (DocLayout-YOLO / Surya / PaddleOCR-Layout) to segment bounding boxes into typed regions (\`Title\`, \`Column1\`, \`Column2\`, \`Table\`, \`Footer\`).
2. Sort regions by **XY-cut / topological reading order** (read Column 1 top-to-bottom completely before Column 2).
3. Parse \`Table\` crops into structured HTML/Markdown tables with explicit row/col spans before feeding to your LLM/RAG chunker.`,
      },
    ],
    exam: [
      {
        question: "Why is HTML table format often better than Markdown tables for complex financial PDFs?",
        answer: "Markdown tables cannot represent merged cells (colspan/rowspan) or multi-level column headers, causing numbers to misalign; HTML <table> tags preserve exact 2D cell topology.",
      },
      {
        question: "What is the fastest way to catch silent VLM hallucinations when extracting invoices or balance sheets?",
        answer: "Run deterministic programmatic invariants on the extracted JSON—such as checking line-item sums equal subtotals, subtotal + tax == total, and verifying exact verbatim quotes or PDF text-layer cross-matches.",
      },
      {
        question: 'When should you use a traditional modular OCR + Layout pipeline (e.g., PaddleOCR/Docling) versus an end-to-end Vision-Language Model for 1 million enterprise PDFs?',
        answer: 'A modular OCR + Layout pipeline runs at **10–50× lower cost and higher throughput** on standard digital/scanned forms and never hallucinates plausible-looking numbers on blurry digits. Use a VLM selectively as a **fallback tier** only on the ~5–10% complex handwritten, skewed, or deeply nested visual documents where layout confidence is low.',
      },
    ],
    cheat: [
      "Route page-by-page: fast native text for clean digital pages; 200+ DPI Document VLM for scans/tables.",
      "Preserve 2D reading order (columns!) and emit HTML `<table>` for merged-cell financial tables.",
      "Never trust extracted numbers blindly—always run sum/date/format validators.",
      "Store page + bounding-box coordinates with every extracted field for 2-second human verification.",

      'Trap to avoid — Trusting VLM-extracted financial tables without arithmetic validation!',

      'Markdown tables cannot represent merged cells (colspan/rowspan) or multi-level column headers, causing numbers to misalign; HTML <table> tags preserve exact 2D.',
    ],
    recap: `Production Document AI routes intelligently between fast native PDF parsing and high-DPI layout/VLM extraction, preserves 2D table structure, attaches bounding-box provenance, and verifies every critical number deterministically.`,
    code: {
      title: "Column-aware reading-order sorter for 2-column document blocks",
      language: "python",
      code: `def sort_two_column_blocks(blocks: list[dict], page_width: float) -> list[dict]:
    mid = page_width / 2.0
    # Group: 0 = full-width header, 1 = left column, 2 = right column
    def key(b):
        x1, y1, x2, _ = b["bbox"]
        if (x2 - x1) > 0.65 * page_width:
            return (0, y1, x1)
        return (1 if (x1 + x2) / 2 < mid else 2, y1, x1)
    return sorted(blocks, key=key)

sample = [
    {"text": "Col2-Line1", "bbox": [320, 100, 580, 120]},
    {"text": "Title",      "bbox": [40,   20, 560,  50]},
    {"text": "Col1-Line1", "bbox": [40,  100, 280, 120]},
]
print([b["text"] for b in sort_two_column_blocks(sample, page_width=600)])`,
      explanation: "Reconstructs proper human reading order across full-width headers and 2-column layouts before chunking or extraction.",
    },
    diagram: {
      title: "And Document In Practice — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  PDF["Incoming PDF / Scan"] --> Route{"Digital or Scan/Table?"}
  Route -->|Clean Digital| Native["Fast Native Parser (1ms)"]
  Route -->|Scan / Table| VLM["200 DPI Layout + Document VLM"]
  VLM --> Val["Arithmetic + Schema Validator"]
  Val --> UI["Typed JSON + Highlight BBoxes"]`,
    },
  },

  "ai-ml-computer-vision-in-depth-vision-language-models-in-practice-clip-grounding-and-vlms": {
    intro: `Traditional computer vision required collecting 5,000 labeled photos every time you added a new product category. **Vision-Language Models** broke the fixed-label prison forever: **CLIP / SigLIP** unlock zero-shot image search and classification, **Open-Vocabulary Detectors (Grounding DINO / OWLv2)** draw bounding boxes for **any** text phrase, and **Generative VLMs** reason, caption, and navigate complex visual interfaces!

| VLM family | Input $\\to$ Output | Latency | Sweet spot |
|---|---|---|---|
| Dual-Encoder (CLIP / SigLIP) | Image & Text $\\to$ shared vector | **<5 ms** | Image search, zero-shot tagging, deduplication |
| Open-Vocab Detector (Grounding DINO) | Image + phrases $\\to$ exact boxes | ~40–80 ms | Zero-shot detection & auto-labeling |
| Generative VLM (Gemini / Qwen-VL) | Image + prompt $\\to$ text / JSON / coords | ~0.5–3 s | Visual reasoning, OCR, charts, UI agents |`,
    prereq: `Contrastive learning (InfoNCE), ViTs, and cosine similarity.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Contrastive alignment | Match $N$ image-text pairs on the diagonal of an $N \\times N$ matrix | Pulls matching pairs together, pushes $N^2 - N$ mismatches apart |
| SigLIP vs CLIP | Know SigLIP replaces global softmax with pairwise sigmoid loss | Removes huge-batch dependency and improves small-batch training |`,
    foundations: `### How CLIP & SigLIP Unlock Zero-Shot Vision

CLIP trains an image encoder $E_I$ and text encoder $E_T$ on 400M+ web \`(image, alt-text)\` pairs so matching pairs have high cosine similarity. To classify a photo into brand-new unseen categories at test time, embed text prompts (\`"a photo of a golden retriever"\`, \`"a photo of a tabby cat"\`) and pick the highest dot product—**zero gradient updates required!**

### The "Bag-of-Words" Blind Spot of Dual-Encoders

Because CLIP compresses an entire image into **one single vector**, it struggles with **compositional spatial relations**: it often gives almost identical cosine scores to "a horse eating grass" vs "grass eating a horse", or "red cube left of blue sphere" vs "blue cube left of red sphere"! Whenever spatial order, counting, or fine reading matters, step up to a **cross-attended Generative VLM**.`,
    concepts: [
      {
        title: "Embedding geometry: CLIP/SigLIP search & prompt ensembling",
        body: `Single-word CLIP prompts (\`"dog"\`) underperform natural templates (\`"a photo of a dog"\`). Averaging embeddings across 5–10 descriptive templates (**prompt ensembling**) boosts zero-shot accuracy by 3–5% for free—and remember to **L2-normalize** both image and text vectors before dot products!

\`\`\`widget
{"kind":"linearalg","preset":"cosine"}
\`\`\`

**Predict → Test → Explain.** Rotate vectors in the cosine similarity lab: in CLIP/SigLIP space, notice there is a known **modality gap**—images cluster in one cone and texts in another—so raw image-to-text cosine scores typically sit around \`0.20–0.35\`, not \`0.95\`! Always calibrate thresholds on validation data rather than assuming \`0.80\`.

> **Common traps.** Using raw CLIP cosine similarity > 0.70 as a threshold for image-text matching! Due to the modality gap, even a **perfect** match in CLIP often scores \`0.30\` (and SigLIP uses a learned temperature + bias inside sigmoid). Calibrate thresholds empirically!`,
      },
      {
        title: "Open-vocabulary grounding + auto-labeling pipelines",
        body: `Need a fast 100-FPS edge YOLO model for a custom safety vest class without labeling 3,000 images by hand? Run **Grounding DINO + SAM 2** offline on unlabeled images with prompt \`"high-visibility safety vest"\`, have a human quickly reject bad boxes, and distill into a tiny fast YOLO model!`,
      },
      {
        title: "Fine-tuning VLMs (LoRA on projector + LLM) and visual evals",
        body: `When a pretrained VLM misses domain-specific nuances (medical scans, circuit boards, proprietary UI icons), freeze the vision encoder initially (or unfreeze carefully with tiny LR) and train LoRA on the multimodal projector + LLM layers using 500–2,000 clean \`(image, question, grounded_answer)\` pairs.`,
      },
    ],
    worked: [
      {
        title: "Choosing the right VLM tier for an e-commerce catalog of 5M products",
        body: `**Three tasks, three tiers:**
1. **Visual search ("Find similar shoes")** $\\to$ **SigLIP** embeddings in HNSW vector index (3 ms, dirt cheap).
2. **Detect & crop brand logo on product photo** $\\to$ **Grounding DINO** (50 ms) or distilled YOLO (4 ms).
3. **Check if product image violates 12 complex marketplace policy rules** $\\to$ **Generative VLM** with structured JSON schema (1.2 s, runs async on upload).

Matching each task to the lightest tier that solves it cuts compute costs by **25x** vs sending everything to a giant VLM!`,
      },
      {
        title: 'Fixing CLIP zero-shot misclassification using prompt ensembling',
        body: `**Setup.** Zero-shot classifying satellite images with bare class names (\`"forest"\`, \`"river"\`, \`"highway"\`) yields 54% accuracy because CLIP was pretrained on full web captions, not single words!

**Fix (Domain Prompt Ensembling):** Embed 5 domain-matched templates per class (\`"a satellite photo of a {c}"\`, \`"an aerial view of {c}"\`, etc.), $L_2$-normalize each template embedding, average them, and re-normalize to one prototype vector per class — jumping zero-shot accuracy from 54% to **69%** with zero fine-tuning!`,
      },
    ],
    exam: [
      {
        question: "Why do dual-encoder models like CLIP often fail on compositional queries like 'a red mug to the left of a blue book'?",
        answer: "Dual-encoders compress the entire image and entire sentence into single fixed vectors independently without cross-token attention, behaving largely like a bag of objects/attributes and losing fine spatial bindings.",
      },
      {
        question: "Why do true matching image-text pairs in CLIP often have cosine similarity around 0.25–0.35 instead of 0.90+?",
        answer: "Because of the 'modality gap': image and text embeddings occupy distinct regions of the hypersphere, so relative ranking (softmax/sigmoid with learned temperature) is meaningful, not raw 0.80 cosine cutoffs.",
      },
      {
        question: 'Why does standard CLIP struggle with compositional binding like distinguishing \'a red cube on top of a blue sphere\' from \'a blue cube on top of a red sphere\'?',
        answer: 'Contrastive image-text pretraining with random web negatives allows CLIP to match images via **bag-of-objects shortcuts** (`red`, `blue`, `cube`, `sphere` all present) without ever needing to bind attributes to exact objects or spatial relations. Fixing this requires hard-negative compositional training (NegCLIP) or dense region-grounded VLM pretraining.',
      },
    ],
    cheat: [
      "Pick the lightest VLM tier: SigLIP (<5 ms search) -> Grounding DINO (boxes) -> Generative VLM (reasoning/OCR).",
      "Calibrate CLIP/SigLIP thresholds empirically—raw cosine matches often sit near 0.25–0.35 due to the modality gap.",
      "Use Grounding DINO / VLM offline to auto-label and distill into tiny fast edge YOLO models.",
      "Use Generative VLMs (not CLIP) whenever counting, spatial relations, or text reading matters.",

      'Trap to avoid — Using raw CLIP cosine similarity > 0.70 as a threshold for image-text matching!',

      'Dual-encoders compress the entire image and entire sentence into single fixed vectors independently without cross-token attention, behaving largely like a bag.',
    ],
    recap: `Vision-language models let you match the tool to the exact visual task: SigLIP for millisecond semantic search, open-vocabulary grounding for zero-shot boxes and distillation, and Generative VLMs for deep compositional reasoning.`,
    code: {
      title: "Zero-shot CLIP/SigLIP cosine scoring with prompt ensembling",
      language: "python",
      code: `import torch, torch.nn.functional as F

def zero_shot_classify(img_emb: torch.Tensor, class_embs: torch.Tensor, temp: float = 0.07) -> torch.Tensor:
    img_norm = F.normalize(img_emb, dim=-1)
    txt_norm = F.normalize(class_embs, dim=-1)
    logits = (img_norm @ txt_norm.T) / temp
    return logits.softmax(dim=-1)

torch.manual_seed(0)
img = torch.randn(1, 512)
classes = torch.randn(3, 512)  # e.g. ["cat", "dog", "bicycle"]
print("Class probs:", [round(p, 3) for p in zero_shot_classify(img, classes)[0].tolist()])`,
      explanation: "L2-normalizes image and class-text embeddings, scales by inverse temperature, and outputs zero-shot class probabilities.",
    },
    diagram: {
      title: "CLIP Grounding And VLMS — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Task["Visual Task"] --> Pick{"Need?"}
  Pick -->|Fast Search / Tag| Sig["SigLIP Dual-Encoder (<5ms)"]
  Pick -->|Zero-Shot Boxes| GD["Grounding DINO -> Distill YOLO"]
  Pick -->|Reasoning / OCR| Gen["Generative VLM (JSON + Coords)"]`,
    },
  },
};
