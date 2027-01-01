# Security System

Real-time face detection and recognition that runs on a PC, a Raspberry Pi 5, a Jetson Nano and an AMD ZCU104 FPGA.

Link: https://github.com/AdityaTakuli/Security-System

## Built

### October 2026 · FPGA port
- Face detector on the FPGA — YOLOv8n in INT8 on the ZCU104's accelerator, 6.24 ms a frame, an exact match with the reference.
- Small accuracy cost — 0.88 points of mAP50 lost going to INT8.
- Recognition on the board from still images — With faces registered on a laptop.
- Build flow in Colab — Fine-tune, convert, quantise and compile without a local Vitis install.

### 2025 · Detection and recognition
- YOLOv8n face detector — Trained on WIDER FACE, exported to ONNX.
- Face recognition — MobileFaceNet embeddings matched by cosine similarity.
- Face registration — Front, left and right views from the webcam.
- Host server — Sends new registrations live to every device.
- Runs on Raspberry Pi and Jetson Nano

## Left
- [ ] Live camera on the ZCU104 — Blocked by a USB link problem.
- [ ] Recognise each tracked face once instead of in every frame, and use the second accelerator core
- [ ] Face recognition on the accelerator, without registering anyone again

## Testing needed
- [ ] Full WIDER FACE evaluation
- [ ] Power use compared with Raspberry Pi and Jetson Nano

## Suggestions
- Try a powered USB 3 hub first for the camera: the project's own notes point to signal or power (Claude)

## Notes
- The CSIR folder holds an older copy of this project.
