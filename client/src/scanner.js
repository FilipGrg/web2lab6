export async function startScanner(videoEl, onCode) {
    const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false
    });

    videoEl.srcObject = stream;
    await videoEl.play();

    if ('BarcodeDetector' in window) {
        const detector = new BarcodeDetector({
            formats: ['ean_13', 'ean_8', 'code_128', 'qr_code']
        });

        let stopped = false;

        const loop = async () => {
            if (stopped) return;
            try {
                const barcodes = await detector.detect(videoEl);
                if (barcodes?.length) onCode(barcodes[0].rawValue);
            } catch {

            }
            requestAnimationFrame(loop);
        };

        loop();

        return {
            mode: 'detector',
            stop() {
                stopped = true;
                stream.getTracks().forEach(t => t.stop());
            }
        };
    }


    return {
        mode: 'manual',
        stop() {
            stream.getTracks().forEach(t => t.stop());
        }
    };
}
