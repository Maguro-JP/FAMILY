"""Writers that turn a prompt into Japanese words.

QwenWriter follows the same transformers usage as MovieMaker's chat worker,
but keeps the model loaded because the family talks every few seconds.
Nothing a writer returns is executed; it is only shown as text.
"""
import os
import threading

DEFAULT_MODEL = "Qwen/Qwen3-0.6B"


class QwenWriter:
    def __init__(self, name=DEFAULT_MODEL):
        import torch
        from transformers import AutoModelForCausalLM, AutoTokenizer

        self.torch = torch
        self.name = name
        torch.set_num_threads(max(1, (os.cpu_count() or 2) - 1))
        self.tokenizer = AutoTokenizer.from_pretrained(name)
        self.model = AutoModelForCausalLM.from_pretrained(name, use_safetensors=True, torch_dtype=torch.float32)
        # One generation at a time keeps memory flat; the family talks slowly anyway.
        self.lock = threading.Lock()

    def generate(self, system, user):
        messages = [dict(role="system", content=system), dict(role="user", content=user)]
        prompt = self.tokenizer.apply_chat_template(
            messages, tokenize=False, add_generation_prompt=True, enable_thinking=False
        )
        inputs = self.tokenizer(prompt, return_tensors="pt")
        with self.lock, self.torch.inference_mode():
            out = self.model.generate(**inputs, max_new_tokens=120, do_sample=True, temperature=0.8, top_p=0.9)
        return self.tokenizer.decode(out[0, inputs.input_ids.shape[-1]:], skip_special_tokens=True).strip()


class NoWriter:
    """No model at all (--echo): the page is told so and keeps to its own fixed lines."""

    name = None
    status = "unavailable"

    def generate(self, system, user):
        raise RuntimeError("started without a model")


class EchoWriter:
    """The same answer to everything. Used by tests."""

    name = "echo"

    def generate(self, system, user):
        return "「テストのセリフです」"


class LazyWriter:
    """Loads the real writer in the background so the window opens at once.

    Until loading finishes (or if it fails) `ready` is False and the
    page keeps using its template lines.
    """

    def __init__(self, factory):
        self.writer = None
        self.error = None
        self.status = "loading"
        threading.Thread(target=self._load, args=(factory,), daemon=True).start()

    def _load(self, factory):
        try:
            self.writer = factory()
            self.status = "ready"
        except Exception as error:  # missing packages, no network on first download, ...
            self.error = str(error)
            self.status = "unavailable"

    @property
    def ready(self):
        return self.writer is not None

    @property
    def name(self):
        return self.writer.name if self.writer else None

    def generate(self, system, user):
        if not self.writer:
            raise RuntimeError("model is not ready")
        return self.writer.generate(system, user)
