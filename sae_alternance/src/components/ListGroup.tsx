import { useState } from "react";

interface Props {
    items: string[];
    heading: string;
    onSelectItem: (item: string) => void;
}   

function ListGroup({ items, heading,onSelectItem }: Readonly<Props>)  {
   
    const [selectedIndex, setSelectedIndex] = useState(-1);

    const handleClick = (index: number) => {
        setSelectedIndex(index);    
        onSelectItem(items[index]); 
    };

    const getMessage = (message: string) => {
        if (items.length === 0) {
            return <p>{message}</p>;
        }
    };


    return (
        <>
            <h1>{heading}</h1>
            {items.length === 0 && getMessage('No items found')}
            <ul className="list-group">
                {items.map((item, index) => (
                    <button
                        type="button"
                        className={selectedIndex === index ? 'list-group-item active text-start w-100' : 'list-group-item text-start w-100'}
                        key={item}
                        onClick={() => handleClick(index)}
                    >
                        {item}
                    </button>
                ))}
            </ul>
        </>
    );
}
export default ListGroup;