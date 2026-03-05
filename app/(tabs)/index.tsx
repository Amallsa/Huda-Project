import { supabase } from '@/lib/supabase';
import { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

export default function HomeScreen() {
  const [locations, setLocations] = useState<any[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchLocations = async () => {
      const { data, error } = await supabase
        .from('locations')
        .select('*');

      if (error) {
        setError(error.message);
      } else {
        setLocations(data || []);
      }
    };

    fetchLocations();
  }, []);

  return (
    <ScrollView contentContainerStyle={{ padding: 20, backgroundColor: 'black' }}>
      <Text style={{ color: 'white', fontSize: 20, marginBottom: 20 }}>
        Supabase Data
      </Text>

      {error ? (
        <Text style={{ color: 'red' }}>Error: {error}</Text>
      ) : (
        locations.map((item) => (
          <View key={item.id} style={{ marginBottom: 15 }}>
            <Text style={{ color: 'white' }}>
              {item.name} - {item.type}
            </Text>
            <Text style={{ color: 'gray' }}>
              Lat: {item.lat} | Lng: {item.lng}
            </Text>
          </View>
        ))
      )}
    </ScrollView>
  );
}