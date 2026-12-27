import { z } from 'zod';

export const SourceSchema = z.object({
  name: z.string().min(1),
  url: z.string().url(),
  checkedAt: z.string().datetime()
});

export const TopicSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  calculator: z.string().min(1),
  inputs: z.record(z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(z.any())])),
  assumptions: z.array(z.string().min(1)),
  sources: z.array(SourceSchema),
  validFrom: z.union([z.string().datetime().nullable(), z.null()]),
  validTo: z.union([z.string().datetime().nullable(), z.null()])
});

export type Topic = z.infer<typeof TopicSchema>;

export function validateTopic(data: unknown): Topic {
  return TopicSchema.parse(data);
}

export function validateDates(topic: Topic): void {
  const now = new Date();
  if (topic.validFrom !== null && topic.validFrom !== undefined) {
    const from = new Date(topic.validFrom);
    if (isNaN(from.getTime())) {
      throw new Error(`Temat "${topic.id}": pole validFrom ma nieprawidłową datę.`);
    }
    if (from > now) {
      throw new Error(`Temat "${topic.id}": dane nie są jeszcze ważne (validFrom w przyszłości: ${topic.validFrom}).`);
    }
  }
  if (topic.validTo !== null && topic.validTo !== undefined) {
    const to = new Date(topic.validTo);
    if (isNaN(to.getTime())) {
      throw new Error(`Temat "${topic.id}": pole validTo ma nieprawidłową datę.`);
    }
    if (to < now) {
      throw new Error(`Temat "${topic.id}": dane są nieaktualne (validTo minęło: ${topic.validTo}).`);
    }
  }
  if (topic.validFrom !== null && topic.validTo !== null) {
    const from = new Date(topic.validFrom!);
    const to = new Date(topic.validTo!);
    if (from > to) {
      throw new Error(`Temat "${topic.id}": validFrom jest po validTo.`);
    }
  }
}
