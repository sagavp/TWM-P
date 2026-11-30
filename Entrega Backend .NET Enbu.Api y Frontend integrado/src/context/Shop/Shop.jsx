import { createContext, useContext, useState } from 'react';
import { orders as saleSeed } from '../../pages/Sales/data/orders';
import { purchases as purchaseSeed } from '../../pages/Purchases/data/purchases';

export const ShopContext = createContext(null);

const flow = ['Recibido', 'En Preparación', 'Enviado', 'Entregado'];

export function nextEstado(estado) {
  const index = flow.indexOf(estado);
  if (index < 0 || index === flow.length - 1) return estado;
  return flow[index + 1];
}

export function transaccionDe(estado) {
  if (estado === 'Cancelada') return 'Cancelada';
  if (estado === 'Entregado') return 'Completada';
  return 'Pendiente';
}

function copyOrder(order) {
  return {
    ...order,
    estadoTransaccion: order.estadoTransaccion || transaccionDe(order.estado),
    seguimiento: order.seguimiento
      ? { ...order.seguimiento, eventos: order.seguimiento.eventos.map((event) => ({ ...event })) }
      : null,
  };
}

const seedQuestions = [
  {
    id: 'q-cafe',
    producto: 'cafe',
    vendedor: 'Granos Del Sur',
    pregunta: '¿El despacho llega a regiones?',
    respuesta: 'Sí, el despacho se cotiza según la comuna.',
  },
];

export function ShopProvider({ children }) {
  const [purchases, setPurchases] = useState(() => purchaseSeed.map(copyOrder));
  const [sales, setSales] = useState(() => saleSeed.map(copyOrder));
  const [stock, setStock] = useState({});
  const [refunds, setRefunds] = useState([]);
  const [messages, setMessages] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [questions, setQuestions] = useState(seedQuestions);
  const [notices, setNotices] = useState([
    { id: 'oferta-notebook', nombre: 'Notebook 14 Pulgadas', precio: 499990 },
  ]);

  function patchList(setList, numero, patch) {
    setList((current) => current.map((order) => (order.numero === numero ? { ...order, ...patch } : order)));
  }

  function advanceSale(numero) {
    const apply = (order) => {
      if (order.numero !== numero) return order;
      const estado = nextEstado(order.estado);
      return { ...order, estado, estadoTransaccion: transaccionDe(estado) };
    };
    setSales((current) => current.map(apply));
    setPurchases((current) => current.map(apply));
  }

  function cancelPurchase(numero) {
    setPurchases((current) =>
      current.map((order) =>
        order.numero === numero && order.estadoTransaccion === 'Pendiente'
          ? { ...order, estado: 'Cancelada', estadoTransaccion: 'Cancelada' }
          : order,
      ),
    );
  }

  function updateTracking(numero, seguimiento) {
    const apply = (order) => (order.numero === numero ? { ...order, seguimiento, requiereDespacho: true } : order);
    setPurchases((current) => current.map(apply));
    setSales((current) => current.map(apply));
  }

  function requestRefund(request) {
    setRefunds((current) => [...current.filter((item) => item.orden !== request.orden), request]);
  }

  function decideRefund(orden, estado) {
    setRefunds((current) => current.map((item) => (item.orden === orden ? { ...item, estado } : item)));
  }

  function addMessage(message) {
    setMessages((current) => [...current, { id: current.length + 1, ...message }]);
  }

  function addReview(review) {
    setReviews((current) => [...current, review]);
  }

  function askQuestion(entry) {
    setQuestions((current) => [...current, { id: `q-${current.length + 1}`, respuesta: '', ...entry }]);
  }

  function answerQuestion(id, respuesta) {
    setQuestions((current) => current.map((item) => (item.id === id ? { ...item, respuesta } : item)));
  }

  function addNotice(notice) {
    setNotices((current) => [{ id: `oferta-${current.length + 1}`, ...notice }, ...current]);
  }

  function available(key, fallback) {
    return stock[key] ?? fallback;
  }

  function take(key, qty, fallback) {
    setStock((current) => ({ ...current, [key]: (current[key] ?? fallback) - qty }));
  }

  return (
    <ShopContext.Provider
      value={{
        purchases,
        sales,
        refunds,
        messages,
        reviews,
        questions,
        notices,
        advanceSale,
        cancelPurchase,
        updateTracking,
        requestRefund,
        decideRefund,
        addMessage,
        addReview,
        askQuestion,
        answerQuestion,
        addNotice,
        available,
        take,
        patchList,
      }}
    >
      {children}
    </ShopContext.Provider>
  );
}

export function useShop() {
  const value = useContext(ShopContext);
  if (!value) throw new Error('useShop requiere ShopProvider');
  return value;
}
