import { EmailEmbeddingRepository } from '../repositories/emailEmbeddingRepository';
import { EmailRepository } from '../repositories/emailRepository';
import { supabase } from '../config/supabase';

export interface NewsletterStory {
  story: string;
  sources: {
    id: string;
    sender: string;
    subject: string;
    date: string;
  }[];
  publishDates: string[];
}

export class NewsletterService {
  /**
   * Identifies newsletters, clusters duplicates with similarity >= 0.90,
   * and aggregates unique stories with their sources.
   */
  static async getDeduplicatedNewsletters(userId: string): Promise<NewsletterStory[]> {
    // 1. Fetch duplicate pairs from database rpc
    const dupPairs = await EmailEmbeddingRepository.findDuplicateNewsletters(userId, 0.90);

    // 2. Fetch all newsletters for the user to include non-duplicates
    const { data: newsletters, error } = await supabase
      .from('emails')
      .select('*, email_categories!inner(category), email_summaries(summary)')
      .eq('user_id', userId)
      .eq('email_categories.category', 'Newsletter');

    if (error) {
      throw new Error(`Failed to fetch newsletters: ${error.message}`);
    }

    const allNewsletters = newsletters || [];
    const newsletterMap = new Map<string, any>();
    allNewsletters.forEach(n => newsletterMap.set(n.id, n));

    // 3. Cluster duplicate IDs (Union-Find grouping logic)
    const clusters: Set<string>[] = [];

    for (const pair of dupPairs) {
      let cluster1 = clusters.find(c => c.has(pair.email_id_1));
      let cluster2 = clusters.find(c => c.has(pair.email_id_2));

      if (cluster1 && cluster2) {
        if (cluster1 !== cluster2) {
          // Merge cluster2 into cluster1
          cluster2.forEach(id => cluster1!.add(id));
          clusters.splice(clusters.indexOf(cluster2), 1);
        }
      } else if (cluster1) {
        cluster1.add(pair.email_id_2);
      } else if (cluster2) {
        cluster2.add(pair.email_id_1);
      } else {
        const newCluster = new Set<string>([pair.email_id_1, pair.email_id_2]);
        clusters.push(newCluster);
      }
    }

    // Track which email IDs are already placed in a cluster
    const clusteredIds = new Set<string>();
    clusters.forEach(c => c.forEach(id => clusteredIds.add(id)));

    // Add remaining single newsletters as individual clusters of size 1
    allNewsletters.forEach(n => {
      if (!clusteredIds.has(n.id)) {
        clusters.push(new Set<string>([n.id]));
      }
    });

    // 4. Assemble final unified stories
    const stories: NewsletterStory[] = [];

    for (const cluster of clusters) {
      const emailIds = Array.from(cluster);
      const sources: NewsletterStory['sources'] = [];
      const publishDates: string[] = [];
      let representativeSummary = '';
      let newestDate = 0;

      for (const emailId of emailIds) {
        const email = newsletterMap.get(emailId);
        if (!email) continue;

        const dateMs = new Date(email.received_at).getTime();

        // Use the summary of the newest email in the cluster as the main "Story" representation
        const summaryObj = email.email_summaries?.[0] || email.email_summaries;
        const summaryText = summaryObj ? summaryObj.summary : email.snippet || '';
        
        if (dateMs > newestDate) {
          newestDate = dateMs;
          representativeSummary = summaryText;
        }

        sources.push({
          id: email.id,
          sender: email.sender,
          subject: email.subject || '(No Subject)',
          date: new Date(email.received_at).toLocaleDateString()
        });

        publishDates.push(new Date(email.received_at).toLocaleDateString());
      }

      if (sources.length > 0) {
        stories.push({
          story: representativeSummary || 'No summary available.',
          sources,
          publishDates
        });
      }
    }

    return stories;
  }
}
